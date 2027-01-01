import type { ServerPage } from "@/lib/server-api";

/**
 * Exhaustive reads of paginated public listings.
 *
 * The public list endpoints paginate with a default page size of 12 and a hard
 * cap of 50 (`MAX_PAGE_SIZE` on the backend, so a crafted `?pageSize=100000`
 * cannot pull a whole table). Pages that are meant to show *everything* — the
 * projects index, the sitemap — therefore cannot simply call the listing helper
 * once: they would silently render only the first page, with nothing in the UI
 * to suggest anything was missing.
 *
 * Asking for the maximum page size instead of looping would only move that
 * silent cut-off from 12 to 50.
 *
 * This reads page 1, takes `totalPages` from the response envelope, and then
 * requests pages 2..N concurrently. The previous implementation awaited each
 * page inside the loop and detected the end by waiting for a short page, which
 * cost one serialized round trip per page — and in this deployment a round trip
 * is Vercel → Render → Postgres in another region, not a local query.
 */

/** The backend's `MAX_PAGE_SIZE`. Requesting more is a validation error. */
export const MAX_PAGE_SIZE = 50;

/**
 * Safety valve.
 *
 * `totalPages` comes from the API, so this bound exists only so a backend that
 * reported a nonsense total could not make us fan out unboundedly.
 */
const MAX_PAGES = 40;

export async function fetchAllPages<TItem>(
  loadPage: (page: number, pageSize: number) => Promise<ServerPage<TItem>>,
  pageSize: number = MAX_PAGE_SIZE,
): Promise<TItem[]> {
  const first = await loadPage(1, pageSize);

  /**
   * No `meta` means the endpoint did not report a total — or the read failed
   * and resolved to an empty page. Returning page 1 alone is the same
   * degraded-but-rendering behaviour the old walk had on a failed read.
   */
  const totalPages = first.meta?.totalPages ?? 1;
  if (totalPages <= 1) return first.items;

  const remaining = Array.from(
    { length: Math.min(totalPages, MAX_PAGES) - 1 },
    (_, index) => index + 2,
  );

  const rest = await Promise.all(remaining.map((page) => loadPage(page, pageSize)));

  return [...first.items, ...rest.flatMap((batch) => batch.items)];
}
