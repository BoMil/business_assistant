import { TenantUser, UserRole } from 'shared/api';

export const SORT_COLUMNS = ['name', 'email', 'role', 'isActive', 'createdAt'] as const;
export type SortColumn = (typeof SORT_COLUMNS)[number];

/** The list's query params; absent ones are `undefined`. Unknown values fall back to the defaults. */
export interface UserListQuery {
  q?: string;
  role?: string;
  status?: string;
  sort?: string;
  dir?: string;
}

/** Owner first when sorting by role ascending. */
const ROLE_ORDER: Record<UserRole, number> = { Owner: 0, Admin: 1, Member: 2 };

/**
 * Search (full name, email or phone, case-insensitive), role filter, status filter (`active` / `inactive`), then sort.
 * Sort defaults to `name` ascending; an unknown `sort` value also falls back to `name`.
 */
export function filterAndSortUsers(
  users: TenantUser[],
  { q, role, status, sort, dir }: UserListQuery,
): TenantUser[] {
  const query = (q ?? '').trim().toLowerCase();
  const column: SortColumn = SORT_COLUMNS.find((c) => c === sort) ?? 'name';
  const factor = dir === 'desc' ? -1 : 1;
  return users
    .filter(
      (u) =>
        (!query ||
          fullName(u).toLowerCase().includes(query) ||
          u.email.toLowerCase().includes(query) ||
          u.phoneNumber.includes(query)) &&
        (!role || u.role === role) &&
        (!status || u.isActive === (status === 'active')),
    )
    .sort((a, b) => factor * compare(sortValue(a, column), sortValue(b, column)));
}

export function fullName(user: Pick<TenantUser, 'firstName' | 'lastName'>): string {
  return `${user.firstName} ${user.lastName}`;
}

function sortValue(user: TenantUser, column: SortColumn): string | number {
  switch (column) {
    case 'name':
      return fullName(user);
    case 'role':
      return ROLE_ORDER[user.role];
    case 'isActive':
      return Number(user.isActive);
    default:
      return user[column];
  }
}

function compare(x: string | number, y: string | number): number {
  return typeof x === 'string' && typeof y === 'string'
    ? x.localeCompare(y)
    : Number(x) - Number(y);
}
