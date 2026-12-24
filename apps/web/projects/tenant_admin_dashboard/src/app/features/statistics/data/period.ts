import { addDays, formatLocalDate, parseLocalDate } from '../../../core/dates/dates';

export const PRESETS = ['thisMonth', 'lastMonth', 'last3Months', 'thisYear', 'lastYear'] as const;
export type Preset = (typeof PRESETS)[number];
export type PeriodKey = Preset | 'custom';

export const GROUP_BYS = ['day', 'week', 'month'] as const;
export type GroupBy = (typeof GROUP_BYS)[number];

export const DEFAULT_PRESET: Preset = 'thisYear';

/** The page's query params; absent ones are `undefined`. `from`/`to` are inclusive local dates (`YYYY-MM-DD`). */
export interface PeriodQuery {
  period?: string;
  from?: string;
  to?: string;
  groupBy?: string;
}

/** A local-calendar period `[start, end)`, both at local midnight. */
export interface Period {
  key: PeriodKey;
  start: Date;
  end: Date;
  groupBy: GroupBy;
}

/** Backend limits (UTC): from ≥ 2000-01-01, to ≤ 2100-01-01, at most 5 × 366 days. */
const MIN_FROM = Date.UTC(2000, 0, 1);
const MAX_TO = Date.UTC(2100, 0, 1);
export const MAX_DAYS = 5 * 366;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole calendar periods: this/last month, the current month and the two before it, this/last year. */
export function presetRange(preset: Preset, today: Date): { start: Date; end: Date } {
  const y = today.getFullYear();
  const m = today.getMonth();
  switch (preset) {
    case 'thisMonth':
      return { start: new Date(y, m, 1), end: new Date(y, m + 1, 1) };
    case 'lastMonth':
      return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1) };
    case 'last3Months':
      return { start: new Date(y, m - 2, 1), end: new Date(y, m + 1, 1) };
    case 'thisYear':
      return { start: new Date(y, 0, 1), end: new Date(y + 1, 0, 1) };
    case 'lastYear':
      return { start: new Date(y - 1, 0, 1), end: new Date(y, 0, 1) };
  }
}

/** Calendar days in `[start, end)`; rounded so a DST change inside the period does not matter. */
export function dayCount(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS);
}

/** Up to 31 days by day, up to ~6 months (186 days) by week, longer by month. */
export function autoGroupBy(start: Date, end: Date): GroupBy {
  const days = dayCount(start, end);
  return days <= 31 ? 'day' : days <= 186 ? 'week' : 'month';
}

/**
 * Reads the query params. Unknown `period` → the default preset; `custom` needs valid `from` ≤ `to` within the backend's
 * limits, otherwise the default preset is used too. `groupBy` is the manual choice, else picked from the period length.
 */
export function readPeriod(query: PeriodQuery, today: Date): Period {
  const manual = GROUP_BYS.find((g) => g === query.groupBy);
  if (query.period === 'custom') {
    const start = parseLocalDate(query.from);
    const last = parseLocalDate(query.to);
    if (start && last && start <= last) {
      const end = addDays(last, 1);
      if (withinLimits(start, end)) {
        return { key: 'custom', start, end, groupBy: manual ?? autoGroupBy(start, end) };
      }
    }
  }
  const key = PRESETS.find((p) => p === query.period) ?? DEFAULT_PRESET;
  const { start, end } = presetRange(key, today);
  return { key, start, end, groupBy: manual ?? autoGroupBy(start, end) };
}

/** Query params for a newly chosen period; a manual `groupBy` is dropped so the new length picks it again. */
export function periodParams(
  key: PeriodKey,
  range?: { start: Date; end: Date },
): Record<string, string | null> {
  return key === 'custom' && range
    ? {
        period: 'custom',
        from: formatLocalDate(range.start),
        to: formatLocalDate(addDays(range.end, -1)),
        groupBy: null,
      }
    : { period: key, from: null, to: null, groupBy: null };
}

/** UTC instants for the requests (`to` exclusive). The backend buckets the timeseries itself, so edge buckets can be partial. */
export function periodRange({ start, end }: Period): { from: string; to: string } {
  return { from: start.toISOString(), to: end.toISOString() };
}

/** Whether `[start, end)` is accepted by the backend. */
export function withinLimits(start: Date, end: Date): boolean {
  return (
    start.getTime() >= MIN_FROM &&
    end.getTime() <= MAX_TO &&
    end.getTime() - start.getTime() <= MAX_DAYS * DAY_MS
  );
}
