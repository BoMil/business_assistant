import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { GroupBy } from './period';
import { StatisticsApi, StatisticsQuery } from './statistics.api';

describe('StatisticsApi', () => {
  const range = { from: '2025-12-31T23:00:00.000Z', to: '2026-12-31T23:00:00.000Z' };
  let query: ReturnType<typeof signal<StatisticsQuery | undefined>>;
  let api: StatisticsApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    query = signal<StatisticsQuery | undefined>({ ...range, types: [] });
    api = TestBed.inject(StatisticsApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function expectGet(path: string, params: object) {
    const req = backend.expectOne((r) => r.url === `http://api/business/statistics/${path}`);
    expect(req.request.method).toBe('GET');
    expect(
      Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.getAll(k)])),
    ).toEqual(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, [v].flat()])));
    return req;
  }

  it('requests the summary for the range, without types when none are selected', () => {
    TestBed.runInInjectionContext(() => api.summaryResource(query));
    TestBed.tick();
    expectGet('events/summary', range).flush({});
  });

  it('repeats the types param for every selected type', () => {
    query.set({ ...range, types: ['Rental', 'Sale'] });
    TestBed.runInInjectionContext(() => api.summaryResource(query));
    TestBed.tick();
    expectGet('events/summary', { ...range, types: ['Rental', 'Sale'] }).flush({});
  });

  it('sends nothing while the query is undefined', () => {
    query.set(undefined);
    TestBed.runInInjectionContext(() => api.transactionsResource(query));
    TestBed.tick();
    backend.expectNone(() => true);

    query.set({ ...range, types: [] });
    TestBed.tick();
    expectGet('transactions', range).flush({ items: [] });
  });

  it('requests the timeseries with the grouping, time zone and types, again when the grouping changes', () => {
    query.set({ ...range, types: ['Sale'] });
    const groupBy = signal<GroupBy>('month');
    TestBed.runInInjectionContext(() => api.timeseriesResource(query, groupBy, 'Europe/Belgrade'));
    TestBed.tick();
    expectGet('events/timeseries', {
      ...range,
      groupBy: 'month',
      timeZone: 'Europe/Belgrade',
      types: 'Sale',
    }).flush([]);

    groupBy.set('week');
    TestBed.tick();
    expectGet('events/timeseries', {
      ...range,
      groupBy: 'week',
      timeZone: 'Europe/Belgrade',
      types: 'Sale',
    }).flush([]);
  });

  it('requests the asset statistics for the range', () => {
    TestBed.runInInjectionContext(() => api.assetsResource(query));
    TestBed.tick();
    expectGet('assets', range).flush({ assets: [], categories: [] });
  });

  it('requests the transactions for the range and types', () => {
    query.set({ ...range, types: ['Production'] });
    TestBed.runInInjectionContext(() => api.transactionsResource(query));
    TestBed.tick();
    expectGet('transactions', { ...range, types: 'Production' }).flush({ items: [] });
  });
});
