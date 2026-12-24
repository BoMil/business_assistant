import { Noun, TransactionStatus } from '../../../core/tenant/transactions';
import {
  AssetStatistics,
  EventsSummary,
  EventsTimeseriesBucket,
  TransactionStatistics,
} from './statistics.models';

export interface Trend {
  /** Change against the previous period in percent; null when the previous value is 0 (shown as "—"). */
  percent: number | null;
  direction: 'up' | 'down' | 'flat';
  /** Whether the change is good news: growth is good, except for `inverse` metrics (costs). Null when flat. */
  good: boolean | null;
}

export function trend(current: number, previous: number, inverse = false): Trend {
  const direction = current > previous ? 'up' : current < previous ? 'down' : 'flat';
  return {
    percent: previous === 0 ? null : ((current - previous) / Math.abs(previous)) * 100,
    direction,
    good: direction === 'flat' ? null : (direction === 'up') !== inverse,
  };
}

export const ASSET_COLUMNS = ['name', 'category', 'eventCount', 'quantity', 'revenue'] as const;
export type AssetColumn = (typeof ASSET_COLUMNS)[number];

/**
 * Client-side sort of the assets table. No direction keeps the server order (revenue descending). Names compare in the
 * active language; `uncategorized` is the label used for assets without a category.
 */
export function sortAssets(
  assets: AssetStatistics[],
  column: string,
  direction: '' | 'asc' | 'desc',
  lang: string,
  uncategorized: string,
): AssetStatistics[] {
  const key = ASSET_COLUMNS.find((c) => c === column);
  if (!key || !direction) return assets;
  const factor = direction === 'desc' ? -1 : 1;
  const value = (a: AssetStatistics): string | number =>
    key === 'category' ? (a.categoryName ?? uncategorized) : a[key];
  return [...assets].sort((a, b) => {
    const x = value(a);
    const y = value(b);
    return (
      factor *
      (typeof x === 'string' && typeof y === 'string'
        ? x.localeCompare(y, lang)
        : Number(x) - Number(y))
    );
  });
}

export const TABS = ['overview', 'events', 'assets'] as const;
export type Tab = (typeof TABS)[number];

/** The `tab` query param; unknown or absent → overview. */
export function readTab(value: string | undefined): Tab {
  return TABS.find((t) => t === value) ?? 'overview';
}

/** Values of the `status` query param (absent = all) and the status each one shows. */
export const STATUS_FILTERS = {
  finished: 'Finished',
  inProgress: 'InProgress',
  pending: 'Pending',
  canceled: 'Canceled',
} as const satisfies Record<string, TransactionStatus>;
export type StatusFilter = keyof typeof STATUS_FILTERS;

/** The `status` query param; unknown or absent → null (all). */
export function readStatus(value: string | undefined): StatusFilter | null {
  return (Object.keys(STATUS_FILTERS) as StatusFilter[]).find((s) => s === value) ?? null;
}

/** Null keeps every item, also those without a status. */
export function filterByStatus(
  items: TransactionStatistics[],
  filter: StatusFilter | null,
): TransactionStatistics[] {
  return filter ? items.filter((i) => i.status === STATUS_FILTERS[filter]) : items;
}

/** One row of the per-period bars; widths in percent of the largest charged amount. */
export interface PeriodBar {
  periodStart: string;
  revenue: number;
  net: number;
  revenueWidth: number;
  /** 0 when the net is negative. */
  netWidth: number;
}

/** Only the periods that have events; both bars scaled to the largest charged amount. */
export function periodBars(buckets: EventsTimeseriesBucket[]): PeriodBar[] {
  const rows = buckets.filter((b) => b.eventCount > 0);
  const max = Math.max(0, ...rows.map((b) => b.revenue));
  const width = (value: number) => (max > 0 ? (Math.max(value, 0) / max) * 100 : 0);
  return rows.map(({ periodStart, revenue, net }) => ({
    periodStart,
    revenue,
    net,
    revenueWidth: width(revenue),
    netWidth: width(net),
  }));
}

export const TRANSACTION_SORT_COLUMNS = [
  'title',
  'from',
  'assetsValue',
  'revenue',
  'costsTotal',
  'net',
] as const;

/** Client-side sort of the transactions table. No direction or an unknown column keeps the server order (from descending). */
export function sortTransactions(
  items: TransactionStatistics[],
  column: string,
  direction: '' | 'asc' | 'desc',
  lang: string,
): TransactionStatistics[] {
  const key = TRANSACTION_SORT_COLUMNS.find((c) => c === column);
  if (!key || !direction) return items;
  const factor = direction === 'desc' ? -1 : 1;
  return [...items].sort((a, b) => {
    const x = a[key];
    const y = b[key];
    return (
      factor *
      (typeof x === 'string' && typeof y === 'string'
        ? key === 'title'
          ? x.localeCompare(y, lang)
          : Date.parse(x) - Date.parse(y)
        : Number(x) - Number(y))
    );
  });
}

/** A translation key with its params. */
export interface Text {
  key: string;
  params?: Record<string, string>;
}

export interface Kpi {
  label: Text;
  value: string;
  /** Change against the previous period; `percent` null means there is no previous value to compare with. */
  trend?: { icon: string; percent: string | null; good: boolean | null };
  /** How the value is made up, shown as one line joined with " · ". */
  notes: Text[];
}

export interface KpiFormats {
  money: Intl.NumberFormat;
  count: Intl.NumberFormat;
  percent: Intl.NumberFormat;
}

const TREND_ICONS = { up: 'trending_up', down: 'trending_down', flat: 'trending_flat' };

function kpiTrend(current: number, previous: number, percent: Intl.NumberFormat, inverse = false) {
  const t = trend(current, previous, inverse);
  return {
    icon: TREND_ICONS[t.direction],
    percent: t.percent === null ? null : percent.format(t.percent / 100),
    good: t.good,
  };
}

/** Overview: charged, costs, net and the count, each with its trend and how it is made up. */
export function overviewKpis(s: EventsSummary, f: KpiFormats, noun: Noun): Kpi[] {
  const p = s.previous;
  return [
    {
      label: { key: 'statistics.kpi.charged' },
      value: f.money.format(s.revenue),
      trend: kpiTrend(s.revenue, p.revenue, f.percent),
      notes: [{ key: 'statistics.kpi.chargedHint' }],
    },
    {
      label: { key: 'statistics.kpi.costs' },
      value: f.money.format(s.costs),
      trend: kpiTrend(s.costs, p.costs, f.percent, true),
      notes: [{ key: 'statistics.kpi.costsHint' }],
    },
    {
      label: { key: 'statistics.kpi.net' },
      value: f.money.format(s.net),
      trend: kpiTrend(s.net, p.net, f.percent),
      notes: [{ key: 'statistics.kpi.netHint' }],
    },
    {
      label: { key: `statistics.noun.${noun}.count` },
      value: f.count.format(s.eventCount),
      trend: kpiTrend(s.eventCount, p.eventCount, f.percent),
      notes: [
        { key: 'statistics.kpi.countHint' },
        { key: 'statistics.kpi.cancelled', params: { count: f.count.format(s.cancelledCount) } },
      ],
    },
  ];
}

/** Events tab: charged with the assets-only part, costs split by included, net, and the finished ones only. */
export function eventsKpis(s: EventsSummary, f: KpiFormats, noun: Noun): Kpi[] {
  const money = (amount: number) => ({ amount: f.money.format(amount) });
  return [
    {
      label: { key: 'statistics.kpi.totalCharged' },
      value: f.money.format(s.revenue),
      notes: [
        {
          key: `statistics.noun.${noun}.countNote`,
          params: { count: f.count.format(s.eventCount) },
        },
        { key: 'statistics.kpi.assetsOnly', params: money(s.assetsValue) },
      ],
    },
    {
      label: { key: 'statistics.kpi.totalCosts' },
      value: f.money.format(s.costs),
      notes: [
        { key: 'statistics.kpi.included', params: money(s.includedCosts) },
        { key: 'statistics.kpi.notIncluded', params: money(s.notIncludedCosts) },
      ],
    },
    {
      label: { key: 'statistics.kpi.net' },
      value: f.money.format(s.net),
      notes: [{ key: 'statistics.kpi.netHint' }],
    },
    {
      label: { key: 'statistics.kpi.finished' },
      value: f.money.format(s.finished.net),
      notes: [
        {
          key: `statistics.noun.${noun}.countNote`,
          params: { count: f.count.format(s.finished.eventCount) },
        },
        { key: 'statistics.kpi.finishedCharged', params: money(s.finished.revenue) },
      ],
    },
  ];
}
