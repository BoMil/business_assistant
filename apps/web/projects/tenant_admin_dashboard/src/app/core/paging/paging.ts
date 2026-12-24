/** `GET .../paged` style list. `pageIndex` is 1-based, `count` is the total over all pages. */
export interface PagedResult<T> {
  pageIndex: number;
  count: number;
  totalPages: number;
  items: T[];
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export const PAGE_SIZES = [10, 20, 50] as const;
const DEFAULT_PAGE_SIZE = 20;

/** The `page` (1-based) and `pageSize` query params; invalid or absent → page 1 and 20 per page. */
export function readPaging(
  page: string | undefined,
  pageSize: string | undefined,
): { page: number; pageSize: number } {
  const p = Number(page);
  const size = Number(pageSize);
  return {
    page: Number.isInteger(p) && p > 0 ? p : 1,
    pageSize: PAGE_SIZES.find((s) => s === size) ?? DEFAULT_PAGE_SIZE,
  };
}

/**
 * The last page when `page` is past the end (its last item was deleted, or a stale link), so the page can move there;
 * null when the page has items or there is nothing at all.
 */
export function lastPageWhenPastEnd(result: PagedResult<unknown>, page: number): number | null {
  return result.items.length === 0 && result.count > 0 && page > 1
    ? Math.max(result.totalPages, 1)
    : null;
}
