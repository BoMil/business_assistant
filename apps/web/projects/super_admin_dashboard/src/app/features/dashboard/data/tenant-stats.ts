import { TenantSummary, TenantType } from 'shared/api';

export interface TenantStats {
  total: number;
  active: number;
  inactive: number;
  /** Active users across all tenants. */
  users: number;
  byType: Record<TenantType, number>;
  /** Tenants created per calendar month, the last 12 months, oldest first; `month` is the 1st of that month. */
  perMonth: { month: Date; count: number }[];
  /** Newest first. */
  recent: TenantSummary[];
}

const RECENT_COUNT = 5;

export function tenantStats(tenants: TenantSummary[], now = new Date()): TenantStats {
  const perMonth = Array.from({ length: 12 }, (_, i) => ({
    month: new Date(now.getFullYear(), now.getMonth() - 11 + i, 1),
    count: 0,
  }));
  const byType: Record<TenantType, number> = { Rental: 0, Farming: 0 };
  let active = 0;
  let users = 0;

  for (const tenant of tenants) {
    byType[tenant.type]++;
    users += tenant.userCount;
    if (tenant.isActive) active++;
    const created = new Date(tenant.createdAt);
    const index =
      11 - ((now.getFullYear() - created.getFullYear()) * 12 + now.getMonth() - created.getMonth());
    if (index >= 0 && index < 12) perMonth[index].count++;
  }

  return {
    total: tenants.length,
    active,
    inactive: tenants.length - active,
    users,
    byType,
    perMonth,
    recent: [...tenants]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, RECENT_COUNT),
  };
}
