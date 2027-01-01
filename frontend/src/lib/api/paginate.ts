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
 * silent cut-off from 12 to 50. This walks the pages until one comes back short.
 */

/** The backend's `MAX_PAGE_SIZE`. Requesting more is a validation error. */
export const MAX_PAGE_SIZE = 50;

/**
 * Safety valve.
 *
 * `fetchAllPages` stops when a page is short, so a listing whose length is an
 * exact multiple of the page size costs one extra empty request — fine. This
 * bound exists only so a backend that ignored `page` could not spin forever.
 */
const MAX_PAGES = 40;

export async function fetchAllPages<TItem>(
  loadPage: (page: number, pageSize: number) => Promise<TItem[]>,
  pageSize: number = MAX_PAGE_SIZE,
): Promise<TItem[]> {
  const items: TItem[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await loadPage(page, pageSize);
    items.push(...batch);

    // A short page is the last page. A failed read resolves to `[]` in these
    // helpers, which ends the walk too — the caller renders what it has rather
    // than failing the page.
    if (batch.length < pageSize) break;
  }

  return items;
}
