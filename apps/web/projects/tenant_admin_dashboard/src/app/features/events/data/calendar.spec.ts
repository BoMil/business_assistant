import { Transaction } from '../../../core/tenant/transactions';
import {
  addMonths,
  eventsByDay,
  monthGrid,
  monthParam,
  monthRange,
  readMonth,
  weekdayNames,
} from './calendar';

const today = new Date(2026, 11, 24);

describe('readMonth / monthParam / addMonths', () => {
  it('reads YYYY-MM and falls back to the current month', () => {
    expect(readMonth('2026-03', today)).toEqual({ year: 2026, month: 2 });
    expect(readMonth(undefined, today)).toEqual({ year: 2026, month: 11 });
    expect(readMonth('2026-13', today)).toEqual({ year: 2026, month: 11 });
    expect(readMonth('1999-05', today)).toEqual({ year: 2026, month: 11 });
    expect(readMonth('2026-3', today)).toEqual({ year: 2026, month: 11 });
  });

  it('writes the param back and crosses year boundaries', () => {
    expect(monthParam({ year: 2026, month: 2 })).toBe('2026-03');
    expect(addMonths({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 });
    expect(addMonths({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
  });
});

describe('monthRange', () => {
  it('is the local month as UTC instants, the end at the next month', () => {
    expect(monthRange({ year: 2026, month: 11 })).toEqual({
      from: new Date(2026, 11, 1).toISOString(),
      to: new Date(2027, 0, 1).toISOString(),
    });
  });
});

describe('monthGrid', () => {
  it('starts on the Monday on or before the 1st and covers the month in whole weeks', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const grid = monthGrid({ year: 2026, month: 11 });
    expect(grid).toHaveLength(5);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[0][0]).toEqual(new Date(2026, 10, 30));
    expect(grid[0][1]).toEqual(new Date(2026, 11, 1));
    expect(grid[4][6]).toEqual(new Date(2027, 0, 3));
    expect(grid.flat().every((day) => day.getDay() === (grid.flat().indexOf(day) + 1) % 7)).toBe(
      true,
    );
  });

  it('has no leading days when the 1st is a Monday, and 6 weeks when needed', () => {
    expect(monthGrid({ year: 2026, month: 5 })[0][0]).toEqual(new Date(2026, 5, 1)); // June 2026
    expect(monthGrid({ year: 2026, month: 7 })).toHaveLength(6); // August 2026: Sat 1st, 31 days
    expect(monthGrid({ year: 2027, month: 1 })).toHaveLength(4); // February 2027: Mon 1st, 28 days
  });
});

describe('eventsByDay', () => {
  const event = (id: string, from: Date | null, to: Date | null) =>
    ({ id, from: from?.toISOString() ?? null, to: to?.toISOString() ?? null }) as Transaction;
  const dec = { year: 2026, month: 11 };
  const ids = (days: Transaction[][], day: number) => days[day - 1].map((e) => e.id);

  it('puts a multi-day event on every day it spans, also across the month boundary', () => {
    const days = eventsByDay(
      [
        event('span', new Date(2026, 11, 10, 18), new Date(2026, 11, 12, 10)),
        event('edge', new Date(2026, 10, 29, 12), new Date(2026, 11, 2, 9)),
        event('tail', new Date(2026, 11, 31, 20), new Date(2027, 0, 2, 10)),
      ],
      dec,
    );
    expect(days).toHaveLength(31);
    expect([9, 10, 11, 12, 13].map((d) => ids(days, d))).toEqual([
      [],
      ['span'],
      ['span'],
      ['span'],
      [],
    ]);
    expect([1, 2, 3].map((d) => ids(days, d))).toEqual([['edge'], ['edge'], []]);
    expect(ids(days, 31)).toEqual(['tail']);
  });

  it('does not put an event ending exactly at midnight on the next day, but keeps a zero-length one', () => {
    const days = eventsByDay(
      [
        event('midnight', new Date(2026, 11, 5, 10), new Date(2026, 11, 6)),
        event('instant', new Date(2026, 11, 8), new Date(2026, 11, 8)),
      ],
      dec,
    );
    expect(ids(days, 5)).toEqual(['midnight']);
    expect(ids(days, 6)).toEqual([]);
    expect(ids(days, 8)).toEqual(['instant']);
  });

  it('sorts each day by start and leaves out events without both dates', () => {
    const days = eventsByDay(
      [
        event('late', new Date(2026, 11, 3, 18), new Date(2026, 11, 3, 20)),
        event('early', new Date(2026, 11, 3, 8), new Date(2026, 11, 3, 9)),
        event('open', new Date(2026, 11, 3, 8), null),
      ],
      dec,
    );
    expect(ids(days, 3)).toEqual(['early', 'late']);
  });
});

describe('weekdayNames', () => {
  it('starts on Monday', () => {
    expect(weekdayNames('en')).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(weekdayNames('sr')[0]).toBe(
      new Intl.DateTimeFormat('sr', { weekday: 'short' }).format(new Date(2026, 11, 21)),
    );
  });
});

describe('time zone', () => {
  it('runs in Europe/Belgrade (pinned in test-setup.ts), so the DST cases below mean something', () => {
    expect(new Date(2026, 11, 1).getTimezoneOffset()).toBe(-60);
    expect(new Date(2027, 6, 1).getTimezoneOffset()).toBe(-120);
  });
});

describe('DST (Europe/Belgrade switches to summer time on 2027-03-28)', () => {
  const march = { year: 2027, month: 2 };

  it('bounds March 2027 at local midnights with different UTC offsets', () => {
    expect(monthRange(march)).toEqual({
      from: '2027-02-28T23:00:00.000Z',
      to: '2027-03-31T22:00:00.000Z',
    });
  });

  it('places events on the 23-hour day and across it', () => {
    const event = (id: string, from: string, to: string) => ({ id, from, to }) as Transaction;
    const days = eventsByDay(
      [
        // 01:00–05:00 local on the 28th (00:00 and 03:00 UTC, the clock jumps 02:00 → 03:00).
        event('short', '2027-03-28T00:00:00.000Z', '2027-03-28T03:00:00.000Z'),
        // 27th 22:00 CET → 29th 01:00 CEST.
        event('across', '2027-03-27T21:00:00.000Z', '2027-03-28T23:00:00.000Z'),
        // Ends exactly at local midnight of the 29th (22:00 UTC): not on the 29th.
        event('midnight', '2027-03-28T10:00:00.000Z', '2027-03-28T22:00:00.000Z'),
      ],
      march,
    );
    const ids = (day: number) => days[day - 1].map((e) => e.id).sort();
    expect(ids(27)).toEqual(['across']);
    expect(ids(28)).toEqual(['across', 'midnight', 'short']);
    expect(ids(29)).toEqual(['across']);
    expect(ids(30)).toEqual([]);
  });
});
