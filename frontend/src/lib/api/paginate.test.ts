import { describe, expect, it, vi } from "vitest";

import { fetchAllPages, MAX_PAGE_SIZE } from "@/lib/api/paginate";

/** Build a loader over a fixed list, paginating it the way the API does. */
function pagedSource(total: number) {
  const items = Array.from({ length: total }, (_, index) => index + 1);
  const loadPage = vi.fn((page: number, pageSize: number) =>
    Promise.resolve(items.slice((page - 1) * pageSize, page * pageSize)),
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
  it("walks every page and concatenates them in order", async () => {
    const { items, loadPage } = pagedSource(25);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual(items);
    expect(loadPage).toHaveBeenCalledTimes(3);
    expect(loadPage.mock.calls.map(([page]) => page)).toEqual([1, 2, 3]);
  });

  it("passes the requested page size through on every call", async () => {
    const { loadPage } = pagedSource(25);

    await fetchAllPages(loadPage, 10);

    for (const [, pageSize] of loadPage.mock.calls) {
      expect(pageSize).toBe(10);
    }
  });

  /**
   * An exact multiple cannot be distinguished from "more to come" without one
   * extra request, so the walk pays for a final empty page. Cheap, and the
   * alternative is silently dropping the last page.
   */
  it("makes one extra request when the total is an exact multiple", async () => {
    const { items, loadPage } = pagedSource(20);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual(items);
    expect(loadPage).toHaveBeenCalledTimes(3);
  });

  it("returns an empty array when the first page is empty", async () => {
    const { loadPage } = pagedSource(0);

    await expect(fetchAllPages(loadPage, 10)).resolves.toEqual([]);
    expect(loadPage).toHaveBeenCalledOnce();
  });

  /**
   * The server helpers resolve to `[]` on failure rather than throwing, so a
   * mid-walk outage ends the walk and the caller renders what it collected.
   */
  it("stops at a failed page instead of looping", async () => {
    const loadPage = vi
      .fn<(page: number, pageSize: number) => Promise<number[]>>()
      .mockResolvedValueOnce([1, 2])
      .mockResolvedValueOnce([]);

    await expect(fetchAllPages(loadPage, 2)).resolves.toEqual([1, 2]);
    expect(loadPage).toHaveBeenCalledTimes(2);
  });

  /** A backend that ignored `page` must not spin forever. */
  it("is bounded when every page comes back full", async () => {
    const loadPage = vi.fn(() => Promise.resolve([1, 2]));

    const result = await fetchAllPages(loadPage, 2);

    expect(loadPage.mock.calls.length).toBeLessThanOrEqual(40);
    expect(result.length).toBeLessThanOrEqual(80);
  });

  it("defaults to the backend's maximum page size", async () => {
    const { loadPage } = pagedSource(1);

    await fetchAllPages(loadPage);

    expect(loadPage).toHaveBeenCalledWith(1, MAX_PAGE_SIZE);
    // Requesting more than this is a validation error on the API.
    expect(MAX_PAGE_SIZE).toBe(50);
  });
});
