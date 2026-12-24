import { autoGroupBy, periodParams, presetRange, readPeriod, withinLimits } from './period';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const today = d(2026, 12, 23);

describe('presetRange', () => {
  it.each([
    ['thisMonth', d(2026, 12, 1), d(2027, 1, 1)],
    ['lastMonth', d(2026, 11, 1), d(2026, 12, 1)],
    ['last3Months', d(2026, 10, 1), d(2027, 1, 1)],
    ['thisYear', d(2026, 1, 1), d(2027, 1, 1)],
    ['lastYear', d(2025, 1, 1), d(2026, 1, 1)],
  ] as const)('%s is a whole calendar period at local midnights', (preset, start, end) => {
    expect(presetRange(preset, today)).toEqual({ start, end });
  });

  it('crosses the year boundary in January', () => {
    expect(presetRange('lastMonth', d(2026, 1, 15))).toEqual({
      start: d(2025, 12, 1),
      end: d(2026, 1, 1),
    });
    expect(presetRange('last3Months', d(2026, 1, 15)).start).toEqual(d(2025, 11, 1));
  });
});

describe('autoGroupBy', () => {
  it.each([
    [d(2026, 1, 1), d(2026, 2, 1), 'day'], // 31 days
    [d(2026, 1, 1), d(2026, 2, 2), 'week'], // 32 days
    [d(2026, 1, 1), d(2026, 7, 6), 'week'], // 186 days
    [d(2026, 1, 1), d(2026, 7, 7), 'month'], // 187 days
    [d(2026, 1, 1), d(2027, 1, 1), 'month'],
  ] as const)('%s – %s → %s', (start, end, groupBy) => {
    expect(autoGroupBy(start, end)).toBe(groupBy);
  });
});

describe('readPeriod', () => {
  it('defaults to this year by month', () => {
    expect(readPeriod({}, today)).toEqual({
      key: 'thisYear',
      start: d(2026, 1, 1),
      end: d(2027, 1, 1),
      groupBy: 'month',
    });
  });

  it('reads a preset and picks the grouping from its length', () => {
    expect(readPeriod({ period: 'thisMonth' }, today).groupBy).toBe('day');
    expect(readPeriod({ period: 'last3Months' }, today).groupBy).toBe('week');
  });

  it('keeps a manual grouping and ignores an unknown one', () => {
    expect(readPeriod({ period: 'thisYear', groupBy: 'week' }, today).groupBy).toBe('week');
    expect(readPeriod({ period: 'thisYear', groupBy: 'hour' }, today).groupBy).toBe('month');
  });

  it('falls back to the default for an unknown period', () => {
    expect(readPeriod({ period: 'forever' }, today).key).toBe('thisYear');
  });

  it('falls back to the default whole period, keeping a manual grouping', () => {
    expect(
      readPeriod({ period: 'custom', from: '2026-03-10', to: '2026-03-04', groupBy: 'day' }, today),
    ).toEqual({ key: 'thisYear', start: d(2026, 1, 1), end: d(2027, 1, 1), groupBy: 'day' });
  });

  it('reads a custom range with an inclusive last day', () => {
    expect(readPeriod({ period: 'custom', from: '2026-03-04', to: '2026-03-10' }, today)).toEqual({
      key: 'custom',
      start: d(2026, 3, 4),
      end: d(2026, 3, 11),
      groupBy: 'day',
    });
  });

  it.each([
    [{ from: '2026-03-10', to: '2026-03-04' }], // reversed
    [{ from: '2026-02-30', to: '2026-03-04' }], // not a date
    [{ from: '2026-03-04' }], // missing end
    [{ from: '1999-12-01', to: '2000-02-01' }], // before 2000-01-01
    [{ from: '2020-01-01', to: '2025-12-31' }], // longer than 5 × 366 days
  ])('falls back to the default for an invalid custom range %o', (query) => {
    expect(readPeriod({ period: 'custom', ...query }, today).key).toBe('thisYear');
  });
});

describe('periodParams', () => {
  it('writes a preset and clears the custom dates and the manual grouping', () => {
    expect(periodParams('lastMonth')).toEqual({
      period: 'lastMonth',
      from: null,
      to: null,
      groupBy: null,
    });
  });

  it('writes a custom range with the inclusive last day, and reads back the same period', () => {
    const params = periodParams('custom', { start: d(2026, 1, 1), end: d(2026, 4, 1) });
    expect(params).toEqual({
      period: 'custom',
      from: '2026-01-01',
      to: '2026-03-31',
      groupBy: null,
    });
    const read = readPeriod(
      { period: params['period']!, from: params['from']!, to: params['to']! },
      today,
    );
    expect(read).toMatchObject({ start: d(2026, 1, 1), end: d(2026, 4, 1) });
  });
});

describe('withinLimits', () => {
  it('accepts up to 5 × 366 days and rejects longer', () => {
    // 2020-01-01 + 1830 days = 2025-01-04; both in winter, so no DST hour in between.
    expect(withinLimits(d(2020, 1, 1), d(2025, 1, 4))).toBe(true);
    expect(withinLimits(d(2020, 1, 1), d(2025, 1, 5))).toBe(false);
  });

  it('rejects a start before 2000-01-01 UTC and an end after 2100-01-01 UTC', () => {
    expect(withinLimits(new Date(Date.UTC(2000, 0, 1)), d(2000, 2, 1))).toBe(true);
    expect(withinLimits(new Date(Date.UTC(1999, 11, 31)), d(2000, 2, 1))).toBe(false);
    expect(withinLimits(d(2099, 6, 1), new Date(Date.UTC(2100, 0, 1)))).toBe(true);
    expect(withinLimits(d(2099, 6, 1), new Date(Date.UTC(2100, 0, 2)))).toBe(false);
  });
});
