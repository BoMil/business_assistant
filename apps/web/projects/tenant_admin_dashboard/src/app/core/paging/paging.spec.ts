import { lastPageWhenPastEnd, PagedResult, readPaging } from './paging';

describe('lastPageWhenPastEnd', () => {
  const result = (items: number, count: number, totalPages: number) =>
    ({ items: Array(items).fill({}), count, totalPages }) as PagedResult<unknown>;

  it('points to the last page when the requested one is past the end', () => {
    expect(lastPageWhenPastEnd(result(0, 41, 3), 4)).toBe(3);
    expect(lastPageWhenPastEnd(result(0, 5, 1), 99)).toBe(1);
  });

  it('is null when the page has items, on page 1, or when there is nothing at all', () => {
    expect(lastPageWhenPastEnd(result(1, 41, 3), 3)).toBeNull();
    expect(lastPageWhenPastEnd(result(0, 5, 1), 1)).toBeNull();
    expect(lastPageWhenPastEnd(result(0, 0, 0), 2)).toBeNull();
  });
});

describe('readPaging', () => {
  it('defaults to page 1 with 20 per page', () => {
    expect(readPaging(undefined, undefined)).toEqual({ page: 1, pageSize: 20 });
  });

  it('reads a valid page and page size', () => {
    expect(readPaging('3', '50')).toEqual({ page: 3, pageSize: 50 });
  });

  it.each([['0'], ['-2'], ['1.5'], ['abc']])('falls back to page 1 for %s', (page) => {
    expect(readPaging(page, '10').page).toBe(1);
  });

  it('falls back to 20 for a page size that is not offered', () => {
    expect(readPaging('2', '1000')).toEqual({ page: 2, pageSize: 20 });
  });
});
