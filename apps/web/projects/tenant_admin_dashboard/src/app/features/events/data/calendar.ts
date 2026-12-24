import { Transaction } from '../../../core/tenant/transactions';

/** A calendar month; `month` is 0-based like `Date`. */
export interface Month {
  year: number;
  month: number;
}

/** The `month` query param (`YYYY-MM`, years 2000–2099); invalid or absent → the month of `today`. */
export function readMonth(value: string | undefined, today: Date): Month {
  const match = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]) - 1;
    if (year >= 2000 && year <= 2099 && month >= 0 && month <= 11) return { year, month };
  }
  return { year: today.getFullYear(), month: today.getMonth() };
}

export function monthParam({ year, month }: Month): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function addMonths({ year, month }: Month, months: number): Month {
  const date = new Date(year, month + months, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

/** The month's local bounds as UTC instants for the request: the first local midnight and that of the next month. */
export function monthRange({ year, month }: Month): { from: string; to: string } {
  return {
    from: new Date(year, month, 1).toISOString(),
    to: new Date(year, month + 1, 1).toISOString(),
  };
}

/** Whole weeks, Monday first, covering the month; days of the neighbouring months fill the first and last week. */
export function monthGrid({ year, month }: Month): Date[][] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // days before the 1st since Monday
  const days = new Date(year, month + 1, 0).getDate();
  const weeks = Math.ceil((lead + days) / 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => new Date(year, month, 1 - lead + w * 7 + d)),
  );
}

/**
 * The events on each day of the month (index = day − 1), sorted by start. An event is on every local day its
 * `[from, to]` overlaps; one ending exactly at midnight is not on the next day. Events without both dates are left out.
 */
export function eventsByDay(events: Transaction[], { year, month }: Month): Transaction[][] {
  const days = new Date(year, month + 1, 0).getDate();
  const sorted = events
    .filter((e) => e.from && e.to)
    .map((e) => ({ e, from: Date.parse(e.from!), to: Date.parse(e.to!) }))
    .sort((a, b) => a.from - b.from);
  return Array.from({ length: days }, (_, i) => {
    const dayStart = new Date(year, month, i + 1).getTime();
    const dayEnd = new Date(year, month, i + 2).getTime();
    return sorted
      .filter(({ from, to }) => from < dayEnd && (to > dayStart || from >= dayStart))
      .map(({ e }) => e);
  });
}

/** Short weekday names, Monday first, in `lang`. */
export function weekdayNames(lang: string): string[] {
  const format = new Intl.DateTimeFormat(lang, { weekday: 'short' });
  // 2024-01-01 was a Monday.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date(2024, 0, 1 + i)));
}
