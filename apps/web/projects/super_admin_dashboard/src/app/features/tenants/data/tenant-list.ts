import { TenantSummary } from 'shared/api';

export const SORT_COLUMNS = [
  'name',
  'slug',
  'type',
  'currency',
  'userCount',
  'isActive',
  'createdAt',
] as const;
export type SortColumn = (typeof SORT_COLUMNS)[number];

/** The list's query params; absent ones are `undefined`. Unknown values fall back to the defaults. */
export interface TenantListQuery {
  q?: string;
  type?: string;
  status?: string;
  sort?: string;
  dir?: string;
}

/**
 * Search (name or slug, case-insensitive), type filter, status filter (`active` / `inactive`), then sort.
 * Sort defaults to `name` ascending; an unknown `sort` value also falls back to `name`.
 */
export function filterAndSortTenants(
  tenants: TenantSummary[],
  { q, type, status, sort, dir }: TenantListQuery,
): TenantSummary[] {
  const query = (q ?? '').trim().toLowerCase();
  const column: SortColumn = SORT_COLUMNS.find((c) => c === sort) ?? 'name';
  const factor = dir === 'desc' ? -1 : 1;
  return tenants
    .filter(
      (t) =>
        (!query || t.name.toLowerCase().includes(query) || t.slug.includes(query)) &&
        (!type || t.type === type) &&
        (!status || t.isActive === (status === 'active')),
    )
    .sort((a, b) => factor * compare(a[column], b[column]));
}

function compare(x: string | number | boolean, y: string | number | boolean): number {
  return typeof x === 'string' && typeof y === 'string'
    ? x.localeCompare(y)
    : Number(x) - Number(y);
}
