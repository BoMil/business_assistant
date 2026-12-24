import { TenantSummary } from 'shared/api';
import { tenantStats } from './tenant-stats';

function tenant(overrides: Partial<TenantSummary>): TenantSummary {
  return {
    id: 'id',
    name: 'T',
    slug: 't',
    type: 'Rental',
    currency: 'EUR',
    isActive: true,
    createdAt: '2026-12-01T10:00:00Z',
    primaryColor: '#000000',
    logoUrl: null,
    userCount: 0,
    ...overrides,
  };
}

describe('tenantStats', () => {
  const now = new Date(2026, 11, 22);

  it('counts tenants, status, users and types', () => {
    const stats = tenantStats(
      [
        tenant({ id: 'a', userCount: 3 }),
        tenant({ id: 'b', isActive: false, type: 'Farming', userCount: 2 }),
        tenant({ id: 'c', type: 'Farming' }),
      ],
      now,
    );

    expect(stats).toMatchObject({
      total: 3,
      active: 2,
      inactive: 1,
      users: 5,
      byType: { Rental: 1, Farming: 2 },
    });
  });

  it('buckets the last 12 months, oldest first, ignoring older tenants', () => {
    const stats = tenantStats(
      [
        tenant({ createdAt: '2026-12-05T12:00:00' }),
        tenant({ createdAt: '2026-12-20T12:00:00' }),
        tenant({ createdAt: '2026-01-15T12:00:00' }),
        tenant({ createdAt: '2025-12-31T12:00:00' }),
      ],
      now,
    );

    expect(stats.perMonth).toHaveLength(12);
    expect(stats.perMonth[0].month).toEqual(new Date(2026, 0, 1));
    expect(stats.perMonth[0].count).toBe(1);
    expect(stats.perMonth[11].month).toEqual(new Date(2026, 11, 1));
    expect(stats.perMonth[11].count).toBe(2);
    expect(stats.perMonth.reduce((sum, m) => sum + m.count, 0)).toBe(3);
  });

  it('lists the 5 newest tenants first', () => {
    const tenants = [1, 2, 3, 4, 5, 6].map((day) =>
      tenant({ id: `t${day}`, createdAt: `2026-12-0${day}T00:00:00Z` }),
    );

    expect(tenantStats(tenants, now).recent.map((t) => t.id)).toEqual([
      't6',
      't5',
      't4',
      't3',
      't2',
    ]);
  });
});
