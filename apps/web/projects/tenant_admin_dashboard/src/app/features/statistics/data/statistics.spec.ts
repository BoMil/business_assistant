import {
  AssetStatistics,
  EventsSummary,
  EventsTimeseriesBucket,
  TransactionStatistics,
} from './statistics.models';
import {
  eventsKpis,
  filterByStatus,
  overviewKpis,
  periodBars,
  readStatus,
  readTab,
  sortAssets,
  sortTransactions,
  trend,
} from './statistics';

describe('trend', () => {
  it('computes the change in percent against the previous value', () => {
    expect(trend(150, 100)).toEqual({ percent: 50, direction: 'up', good: true });
    expect(trend(75, 100)).toEqual({ percent: -25, direction: 'down', good: false });
  });

  it('reads growth as bad for inverse metrics (costs)', () => {
    expect(trend(150, 100, true).good).toBe(false);
    expect(trend(50, 100, true).good).toBe(true);
  });

  it('has no percent when the previous value is 0', () => {
    expect(trend(40, 0)).toEqual({ percent: null, direction: 'up', good: true });
    expect(trend(0, 0)).toEqual({ percent: null, direction: 'flat', good: null });
  });

  it('measures against the magnitude of a negative previous value', () => {
    expect(trend(-50, -100)).toEqual({ percent: 50, direction: 'up', good: true });
  });
});

describe('sortAssets', () => {
  const asset = (overrides: Partial<AssetStatistics>): AssetStatistics => ({
    assetId: 'id',
    name: 'N',
    categoryId: null,
    categoryName: null,
    eventCount: 0,
    quantity: 0,
    revenue: 0,
    ...overrides,
  });
  const assets = [
    asset({ assetId: 's', name: 'Шатор', categoryName: 'Шатори', quantity: 2, revenue: 300 }),
    asset({ assetId: 'b', name: 'Бина', quantity: 5, revenue: 200 }),
    asset({ assetId: 'a', name: 'Агрегат', categoryName: 'Струја', quantity: 1, revenue: 100 }),
  ];
  const ids = (column: string, direction: '' | 'asc' | 'desc') =>
    sortAssets(assets, column, direction, 'sr', 'Без категорије').map((a) => a.assetId);

  it('keeps the server order without a direction or for an unknown column', () => {
    expect(ids('name', '')).toEqual(['s', 'b', 'a']);
    expect(ids('price', 'asc')).toEqual(['s', 'b', 'a']);
  });

  it('sorts names in the language and numbers numerically', () => {
    expect(ids('name', 'asc')).toEqual(['a', 'b', 's']);
    expect(ids('quantity', 'desc')).toEqual(['b', 's', 'a']);
    expect(ids('revenue', 'asc')).toEqual(['a', 'b', 's']);
  });

  it('sorts a missing category by its label', () => {
    expect(ids('category', 'asc')).toEqual(['b', 'a', 's']);
  });

  it('does not mutate the input', () => {
    const copy = [...assets];
    ids('name', 'asc');
    expect(assets).toEqual(copy);
  });
});

const transaction = (overrides: Partial<TransactionStatistics>): TransactionStatistics => ({
  id: 'id',
  title: 'T',
  type: 'Rental',
  from: '2026-01-01T10:00:00Z',
  to: null,
  status: null,
  clientId: null,
  clientName: null,
  assetsValue: 0,
  costs: [],
  revenue: 0,
  costsTotal: 0,
  net: 0,
  ...overrides,
});

describe('readTab', () => {
  it('reads a known tab and falls back to overview', () => {
    expect(readTab('events')).toBe('events');
    expect(readTab('assets')).toBe('assets');
    expect(readTab(undefined)).toBe('overview');
    expect(readTab('settings')).toBe('overview');
  });
});

describe('readStatus / filterByStatus', () => {
  const items = [
    transaction({ id: 'f', status: 'Finished' }),
    transaction({ id: 'i', status: 'InProgress' }),
    transaction({ id: 'p', status: 'Pending' }),
    transaction({ id: 'c', status: 'Canceled' }),
    transaction({ id: 'n', status: null }),
  ];
  const ids = (status: string | undefined) =>
    filterByStatus(items, readStatus(status)).map((i) => i.id);

  it('keeps everything, also items without a status, when no or an unknown status is given', () => {
    expect(readStatus(undefined)).toBeNull();
    expect(readStatus('Finished')).toBeNull();
    expect(ids(undefined)).toEqual(['f', 'i', 'p', 'c', 'n']);
  });

  it.each([
    ['finished', 'f'],
    ['inProgress', 'i'],
    ['pending', 'p'],
    ['canceled', 'c'],
  ])('%s keeps only that status', (status, id) => {
    expect(ids(status)).toEqual([id]);
  });
});

describe('periodBars', () => {
  const bucket = (periodStart: string, revenue: number, net: number, eventCount = 1) =>
    ({ periodStart, revenue, costs: revenue - net, net, eventCount }) as EventsTimeseriesBucket;

  it('keeps only periods with events and scales both bars to the largest charged amount', () => {
    expect(periodBars([bucket('a', 0, 0, 0), bucket('b', 200, 150), bucket('c', 100, 25)])).toEqual(
      [
        { periodStart: 'b', revenue: 200, net: 150, revenueWidth: 100, netWidth: 75 },
        { periodStart: 'c', revenue: 100, net: 25, revenueWidth: 50, netWidth: 12.5 },
      ],
    );
  });

  it('draws a negative net with width 0', () => {
    expect(periodBars([bucket('a', 100, -40)])[0]).toMatchObject({
      revenueWidth: 100,
      netWidth: 0,
    });
  });

  it('has zero widths when nothing was charged', () => {
    expect(periodBars([bucket('a', 0, -10)])[0]).toMatchObject({ revenueWidth: 0, netWidth: 0 });
  });
});

describe('sortTransactions', () => {
  const items = [
    transaction({ id: 'b', title: 'Бина', from: '2026-03-01T00:00:00Z', net: 10 }),
    transaction({ id: 'a', title: 'Агрегат', from: '2026-01-01T00:00:00Z', net: 30 }),
    transaction({ id: 's', title: 'Шатор', from: '2026-02-01T00:00:00Z', net: -5 }),
  ];
  const ids = (column: string, direction: '' | 'asc' | 'desc') =>
    sortTransactions(items, column, direction, 'sr').map((i) => i.id);

  it('keeps the server order without a direction or for an unknown column', () => {
    expect(ids('title', '')).toEqual(['b', 'a', 's']);
    expect(ids('status', 'asc')).toEqual(['b', 'a', 's']);
  });

  it('sorts titles in the language, dates by time and amounts numerically', () => {
    expect(ids('title', 'asc')).toEqual(['a', 'b', 's']);
    expect(ids('from', 'asc')).toEqual(['a', 's', 'b']);
    expect(ids('net', 'desc')).toEqual(['a', 'b', 's']);
  });
});

describe('KPI cards', () => {
  const totals = {
    revenue: 300,
    costs: 50,
    net: 250,
    eventCount: 4,
    cancelledCount: 1,
    assetsValue: 280,
    includedCosts: 20,
    notIncludedCosts: 30,
    finished: { eventCount: 2, revenue: 120, net: 100 },
  };
  const summary: EventsSummary = { ...totals, previous: { ...totals, revenue: 200, costs: 0 } };
  const formats = {
    money: new Intl.NumberFormat('en'),
    count: new Intl.NumberFormat('en'),
    percent: new Intl.NumberFormat('en', { style: 'percent', signDisplay: 'exceptZero' }),
  };

  it('overview: trend per card, no percent when the previous value is 0, and how each value is made up', () => {
    const [charged, costs, , count] = overviewKpis(summary, formats, 'events');
    expect(charged).toMatchObject({
      label: { key: 'statistics.kpi.charged' },
      value: '300',
      trend: { percent: '+50%', good: true },
      notes: [{ key: 'statistics.kpi.chargedHint' }],
    });
    expect(costs.trend?.percent).toBeNull();
    expect(count.label.key).toBe('statistics.noun.events.count');
    expect(count.notes[1]).toEqual({ key: 'statistics.kpi.cancelled', params: { count: '1' } });
  });

  it('events: no trend, with the assets-only part, the cost split and the finished ones', () => {
    const [charged, costs, net, finished] = eventsKpis(summary, formats, 'transactions');
    expect(charged.trend).toBeUndefined();
    expect(charged.notes).toEqual([
      { key: 'statistics.noun.transactions.countNote', params: { count: '4' } },
      { key: 'statistics.kpi.assetsOnly', params: { amount: '280' } },
    ]);
    expect(costs.notes.map((n) => n.params?.['amount'])).toEqual(['20', '30']);
    expect(net.value).toBe('250');
    expect(finished).toMatchObject({
      value: '100',
      notes: [{ params: { count: '2' } }, { params: { amount: '120' } }],
    });
  });
});
