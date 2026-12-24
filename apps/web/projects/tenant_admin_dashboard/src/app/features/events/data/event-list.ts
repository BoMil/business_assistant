import { addDays, parseLocalDate } from '../../../core/dates/dates';
import { TransactionStatus } from '../../../core/tenant/transactions';

export type EventsView = 'table' | 'calendar';

/** The `view` query param; anything but `calendar` is the table. */
export function readView(value: string | undefined): EventsView {
  return value === 'calendar' ? 'calendar' : 'table';
}

/** Values of the `status` query param: the backend's TransactionStatus names. */
export const STATUSES: readonly TransactionStatus[] = [
  'Pending',
  'InProgress',
  'Finished',
  'Canceled',
];

/** The `status` query param; unknown or absent → null (all). */
export function readStatus(value: string | undefined): TransactionStatus | null {
  return STATUSES.find((s) => s === value) ?? null;
}

/** The dates the period filter accepts (same as the date picker's min/max). */
export const MIN_DATE = new Date(2000, 0, 2);
export const MAX_DATE = new Date(2099, 11, 31);

/**
 * The `from`/`to` query params (inclusive local dates, `YYYY-MM-DD`, each optional) as UTC instants for the request:
 * `from` at local midnight, `to` at the next local midnight (exclusive). Dates outside 2000–2099 and a reversed range
 * are ignored.
 */
export function readPeriod(
  from: string | undefined,
  to: string | undefined,
): { start: Date | null; last: Date | null; from: string | null; to: string | null } {
  const inRange = (d: Date | null) => (d && d >= MIN_DATE && d <= MAX_DATE ? d : null);
  let start = inRange(parseLocalDate(from));
  let last = inRange(parseLocalDate(to));
  if (start && last && start > last) start = last = null;
  return {
    start,
    last,
    from: start ? start.toISOString() : null,
    to: last ? addDays(last, 1).toISOString() : null,
  };
}

/** "from – to" in the given format, just "from" without an end, null without a date. */
export function dateRangeLabel(
  from: string | null,
  to: string | null,
  format: Intl.DateTimeFormat,
): string | null {
  if (!from) return null;
  const start = new Date(from);
  if (!to) return format.format(start);
  const end = new Date(to);
  return end >= start
    ? format.formatRange(start, end)
    : `${format.format(start)} – ${format.format(end)}`;
}
