import { dateRangeLabel, readPeriod, readStatus, readView } from './event-list';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);

describe('readView / readStatus', () => {
  it('reads the calendar view and defaults to the table', () => {
    expect(readView('calendar')).toBe('calendar');
    expect(readView(undefined)).toBe('table');
    expect(readView('list')).toBe('table');
  });

  it('reads a TransactionStatus name and ignores anything else', () => {
    expect(readStatus('Pending')).toBe('Pending');
    expect(readStatus('Canceled')).toBe('Canceled');
    expect(readStatus('pending')).toBeNull();
    expect(readStatus(undefined)).toBeNull();
  });
});

describe('readPeriod', () => {
  it('sends local midnights as UTC, the end exclusive on the day after the last', () => {
    expect(readPeriod('2026-12-01', '2026-12-31')).toEqual({
      start: d(2026, 12, 1),
      last: d(2026, 12, 31),
      from: d(2026, 12, 1).toISOString(),
      to: d(2027, 1, 1).toISOString(),
    });
  });

  it('accepts either bound alone', () => {
    expect(readPeriod('2026-12-01', undefined)).toMatchObject({
      from: d(2026, 12, 1).toISOString(),
      to: null,
    });
    expect(readPeriod(undefined, '2026-12-31')).toMatchObject({
      from: null,
      to: d(2027, 1, 1).toISOString(),
    });
  });

  it('ignores dates outside 2000–2099', () => {
    expect(readPeriod('1999-12-31', '2100-01-01')).toEqual({
      start: null,
      last: null,
      from: null,
      to: null,
    });
  });

  it('ignores invalid dates and a reversed range', () => {
    expect(readPeriod('2026-02-30', 'x')).toEqual({
      start: null,
      last: null,
      from: null,
      to: null,
    });
    expect(readPeriod('2026-12-31', '2026-12-01')).toEqual({
      start: null,
      last: null,
      from: null,
      to: null,
    });
  });
});

describe('dateRangeLabel', () => {
  const format = new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

  it('is null without a start, the start alone without an end, and a range otherwise', () => {
    expect(dateRangeLabel(null, null, format)).toBeNull();
    expect(dateRangeLabel('2026-12-24T10:00:00Z', null, format)).toBe('12/24/2026');
    expect(dateRangeLabel('2026-12-24T10:00:00Z', '2026-12-26T10:00:00Z', format)).toBe(
      format.formatRange(new Date('2026-12-24T10:00:00Z'), new Date('2026-12-26T10:00:00Z')),
    );
  });

  it('does not throw for an end before the start', () => {
    expect(dateRangeLabel('2026-12-26T10:00:00Z', '2026-12-24T10:00:00Z', format)).toBe(
      '12/26/2026 – 12/24/2026',
    );
  });
});
