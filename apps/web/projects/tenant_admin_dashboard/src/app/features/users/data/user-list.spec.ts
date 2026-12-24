import { TenantUser } from 'shared/api';
import { filterAndSortUsers, UserListQuery } from './user-list';

function user(overrides: Partial<TenantUser>): TenantUser {
  return {
    id: 'id',
    firstName: 'F',
    lastName: 'L',
    email: 'f@x.rs',
    phoneNumber: '060000',
    role: 'Member',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    imgUrl: null,
    ...overrides,
  };
}

const users = [
  user({
    id: 'm',
    firstName: 'Марко',
    lastName: 'Петровић',
    email: 'marko@firma.rs',
    phoneNumber: '0641112222',
    createdAt: '2026-03-01T00:00:00Z',
  }),
  user({
    id: 'a',
    firstName: 'Ана',
    lastName: 'Јовић',
    email: 'ana@firma.rs',
    role: 'Owner',
    createdAt: '2026-01-01T00:00:00Z',
  }),
  user({
    id: 'b',
    firstName: 'Бојан',
    lastName: 'Илић',
    email: 'bojan@drugo.rs',
    role: 'Admin',
    isActive: false,
    createdAt: '2026-02-01T00:00:00Z',
  }),
];

const ids = (query: UserListQuery) => filterAndSortUsers(users, query).map((u) => u.id);

describe('filterAndSortUsers', () => {
  it('returns everything sorted by full name ascending by default', () => {
    expect(ids({})).toEqual(['a', 'b', 'm']);
  });

  it('searches the full name case-insensitively and ignores surrounding spaces', () => {
    expect(ids({ q: '  марко пет ' })).toEqual(['m']);
  });

  it('searches the email and the phone number', () => {
    expect(ids({ q: 'DRUGO' })).toEqual(['b']);
    expect(ids({ q: '064111' })).toEqual(['m']);
  });

  it('filters by role and status, combined with search', () => {
    expect(ids({ role: 'Owner' })).toEqual(['a']);
    expect(ids({ status: 'inactive' })).toEqual(['b']);
    expect(ids({ status: 'active', q: 'firma' })).toEqual(['a', 'm']);
  });

  it.each([
    ['name', 'desc', ['m', 'b', 'a']],
    ['email', 'asc', ['a', 'b', 'm']],
    ['role', 'asc', ['a', 'b', 'm']],
    ['role', 'desc', ['m', 'b', 'a']],
    ['isActive', 'asc', ['b', 'm', 'a']],
    ['createdAt', 'desc', ['m', 'b', 'a']],
  ])('sorts by %s %s', (sort, dir, expected) => {
    expect(ids({ sort, dir })).toEqual(expected);
  });

  it('falls back to name for an unknown sort column', () => {
    expect(ids({ sort: 'password', dir: 'desc' })).toEqual(['m', 'b', 'a']);
  });

  it('does not mutate the input', () => {
    const copy = [...users];
    filterAndSortUsers(users, { sort: 'role' });
    expect(users).toEqual(copy);
  });
});
