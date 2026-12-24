import { addDays, formatLocalDate, parseLocalDate } from './dates';

describe('parseLocalDate / formatLocalDate', () => {
  it('round-trips a local date and rejects malformed input', () => {
    expect(formatLocalDate(parseLocalDate('2026-02-28')!)).toBe('2026-02-28');
    expect(parseLocalDate('2026-2-28')).toBeNull();
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate(undefined)).toBeNull();
  });
});

describe('addDays', () => {
  it('moves by calendar days, across months and the DST change', () => {
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
    expect(addDays(new Date(2027, 2, 27), 2)).toEqual(new Date(2027, 2, 29));
  });
});
