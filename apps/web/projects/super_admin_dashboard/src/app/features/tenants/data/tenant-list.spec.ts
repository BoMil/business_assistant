import { TenantSummary } from 'shared/api';
import { filterAndSortTenants, TenantListQuery } from './tenant-list';

function tenant(overrides: Partial<TenantSummary>): TenantSummary {
  return {
    id: 'id',
    name: 'T',
    slug: 't',
    type: 'Rental',
    currency: 'EUR',
    isActive: true,
    createdAt: '2026-01-01T00:00:00Z',
    primaryColor: '#000000',
    logoUrl: null,
    userCount: 0,
    ...overrides,
  };
}

const tenants = [
  tenant({ id: 'b', name: 'Beta Rent', slug: 'beta', userCount: 5, isActive: false }),
  tenant({ id: 'a', name: 'Alpha Events', slug: 'alpha-ev', type: 'Farming', userCount: 12 }),
  tenant({ id: 'c', name: 'Gama', slug: 'gama-farm', type: 'Farming', userCount: 1 }),
];

const ids = (query: TenantListQuery) => filterAndSortTenants(tenants, query).map((t) => t.id);

describe('filterAndSortTenants', () => {
  it('returns everything sorted by name ascending by default', () => {
    expect(ids({})).toEqual(['a', 'b', 'c']);
  });

  it('searches the name case-insensitively and ignores surrounding spaces', () => {
    expect(ids({ q: '  RENT ' })).toEqual(['b']);
  });

  it('searches the slug', () => {
    expect(ids({ q: 'farm' })).toEqual(['c']);
  });

  it('filters by type', () => {
    expect(ids({ type: 'Farming' })).toEqual(['a', 'c']);
  });

  it('filters by status', () => {
    expect(ids({ status: 'active' })).toEqual(['a', 'c']);
    expect(ids({ status: 'inactive' })).toEqual(['b']);
  });

  it.each([
    ['name', 'asc', ['a', 'b', 'c']],
    ['name', 'desc', ['c', 'b', 'a']],
    ['userCount', 'asc', ['c', 'b', 'a']],
    ['userCount', 'desc', ['a', 'b', 'c']],
    ['isActive', 'asc', ['b', 'a', 'c']],
    ['isActive', 'desc', ['a', 'c', 'b']],
  ])('sorts by %s %s', (sort, dir, expected) => {
    expect(ids({ sort, dir })).toEqual(expected);
  });

  it('falls back to name for an unknown sort column', () => {
    expect(ids({ sort: 'foo' })).toEqual(['a', 'b', 'c']);
    expect(ids({ sort: 'foo', dir: 'desc' })).toEqual(['c', 'b', 'a']);
  });

  it('does not mutate the input', () => {
    const copy = [...tenants];
    filterAndSortTenants(tenants, { sort: 'userCount' });
    expect(tenants).toEqual(copy);
  });
});
