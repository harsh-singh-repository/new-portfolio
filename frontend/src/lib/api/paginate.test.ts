import { describe, expect, it, vi } from "vitest";

import { fetchAllPages, MAX_PAGE_SIZE } from "@/lib/api/paginate";
import type { ServerPage } from "@/lib/server-api";

type Loader = (page: number, pageSize: number) => Promise<ServerPage<number>>;

/** Build a loader over a fixed list, paginating it the way the API does. */
function pagedSource(total: number) {
  const items = Array.from({ length: total }, (_, index) => index + 1);
  const loadPage = vi.fn((page: number, pageSize: number) =>
    Promise.resolve({
      items: items.slice((page - 1) * pageSize, page * pageSize),
      meta: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    }),
  );
  return { items, loadPage };
}

describe("fetchAllPages", () => {
  it("returns a single short page without asking for another", async () => {
    const { items, loadPage } = pagedSource(5);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual(items);
    expect(loadPage).toHaveBeenCalledOnce();
  });

  /**
   * The bug this exists to prevent: a listing longer than one page rendering
   * only its first page, with nothing to indicate the rest was dropped.
   */
  it("reads every page and concatenates them in order", async () => {
    const { items, loadPage } = pagedSource(25);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual(items);
    expect(loadPage).toHaveBeenCalledTimes(3);
    expect(loadPage.mock.calls.map(([page]) => page)).toEqual([1, 2, 3]);
  });

  /**
   * Pages after the first are requested concurrently rather than awaited one
   * at a time. In production each page is a cross-region round trip, so a
   * serialized walk put N of them on the critical path of an index render.
   */
  it("requests the remaining pages concurrently", async () => {
    let inFlight = 0;
    let peakInFlight = 0;

    const loadPage = vi.fn(async (page: number, pageSize: number) => {
      inFlight += 1;
      peakInFlight = Math.max(peakInFlight, inFlight);
      await Promise.resolve();
      inFlight -= 1;
      return {
        items: [page],
        meta: { page, pageSize, total: 40, totalPages: 4 },
      };
    });

    await fetchAllPages(loadPage, 10);

    expect(loadPage).toHaveBeenCalledTimes(4);
    // Pages 2, 3 and 4 overlap; only page 1 is awaited on its own.
    expect(peakInFlight).toBeGreaterThan(1);
  });

  it("passes the requested page size through on every call", async () => {
    const { loadPage } = pagedSource(25);

    await fetchAllPages(loadPage, 10);

    for (const [, pageSize] of loadPage.mock.calls) {
      expect(pageSize).toBe(10);
    }
  });

  /**
   * `totalPages` tells us exactly where the listing ends, so an exact multiple
   * no longer costs a speculative empty request the way walking-until-short did.
   */
  it("makes no extra request when the total is an exact multiple", async () => {
    const { items, loadPage } = pagedSource(20);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual(items);
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  it("returns an empty array when the first page is empty", async () => {
    const { loadPage } = pagedSource(0);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual([]);
    expect(loadPage).toHaveBeenCalledOnce();
  });

  /**
   * The server helpers resolve to an empty page on failure rather than
   * throwing. Without `meta` there is no total to fan out against, so the
   * caller renders what it has instead of guessing.
   */
  it("does not fan out when the first page reports no metadata", async () => {
    const loadPage = vi.fn<Loader>().mockResolvedValue({ items: [1, 2] });

    await expect(fetchAllPages(loadPage, 2)).resolves.toEqual([1, 2]);
    expect(loadPage).toHaveBeenCalledOnce();
  });

  /**
   * A later page failing resolves to an empty page, which drops those items but
   * must not discard the pages that did load.
   */
  it("keeps the pages that succeeded when a later page fails", async () => {
    const loadPage = vi.fn<Loader>(async (page, pageSize) => {
      if (page === 2) return { items: [] };
      return { items: [page], meta: { page, pageSize, total: 30, totalPages: 3 } };
    });

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual([1, 3]);
  });

  /** A backend reporting a nonsense total must not make us fan out unboundedly. */
  it("is bounded when the reported page count is implausible", async () => {
    const loadPage = vi.fn<Loader>(async (page, pageSize) => ({
      items: [page],
      meta: { page, pageSize, total: 1_000_000, totalPages: 10_000 },
    }));

    const result = await fetchAllPages(loadPage, 2);

    expect(loadPage.mock.calls.length).toBeLessThanOrEqual(40);
    expect(result.length).toBeLessThanOrEqual(40);
  });

  it("defaults to the backend's maximum page size", async () => {
    const { loadPage } = pagedSource(1);

    await fetchAllPages(loadPage);

    expect(loadPage).toHaveBeenCalledWith(1, MAX_PAGE_SIZE);
    // Requesting more than this is a validation error on the API.
    expect(MAX_PAGE_SIZE).toBe(50);
  });
});
