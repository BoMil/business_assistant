import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { EventsApi, EventsQuery } from './events.api';
import { CreateTransactionRequest, UpdateTransactionRequest } from './events.models';

const BASE = 'http://api/business';

describe('EventsApi', () => {
  let api: EventsApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    api = TestBed.inject(EventsApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function params(req: ReturnType<HttpTestingController['expectOne']>) {
    return Object.fromEntries(
      req.request.params.keys().map((k) => [k, req.request.params.getAll(k)]),
    );
  }

  const empty: EventsQuery = {
    page: 1,
    pageSize: 20,
    search: '',
    from: null,
    to: null,
    status: null,
    types: [],
    clientId: null,
  };

  it('requests the page without empty filters, with every filter set, and nothing while idle', () => {
    const query = signal<EventsQuery | undefined>(empty);
    TestBed.runInInjectionContext(() => api.listResource(query));
    TestBed.tick();
    let req = backend.expectOne((r) => r.url === `${BASE}/transactions`);
    expect(req.request.method).toBe('GET');
    expect(params(req)).toEqual({ page: ['1'], pageSize: ['20'] });
    req.flush({ items: [] });

    query.set({
      page: 2,
      pageSize: 50,
      search: 'свадба',
      from: '2026-11-30T23:00:00.000Z',
      to: '2026-12-31T23:00:00.000Z',
      status: 'InProgress',
      types: ['Rental', 'Sale'],
      clientId: 'c1',
    });
    TestBed.tick();
    req = backend.expectOne((r) => r.url === `${BASE}/transactions`);
    expect(params(req)).toEqual({
      page: ['2'],
      pageSize: ['50'],
      search: ['свадба'],
      from: ['2026-11-30T23:00:00.000Z'],
      to: ['2026-12-31T23:00:00.000Z'],
      status: ['InProgress'],
      types: ['Rental', 'Sale'],
      clientId: ['c1'],
    });
    req.flush({ items: [] });

    query.set(undefined);
    TestBed.tick();
    backend.expectNone(() => true);
  });

  it('requests the date range only while a range is given', () => {
    const range = signal<{ from: string; to: string } | undefined>(undefined);
    TestBed.runInInjectionContext(() => api.rangeResource(range));
    TestBed.tick();
    backend.expectNone(() => true);

    range.set({ from: '2026-11-30T23:00:00.000Z', to: '2026-12-31T23:00:00.000Z' });
    TestBed.tick();
    const req = backend.expectOne((r) => r.url === `${BASE}/transactions/by-date-range`);
    expect(params(req)).toEqual({
      from: ['2026-11-30T23:00:00.000Z'],
      to: ['2026-12-31T23:00:00.000Z'],
    });
    req.flush([]);
  });

  it('requests the detail only with an id', () => {
    const id = signal<string | undefined>(undefined);
    TestBed.runInInjectionContext(() => api.detailResource(id));
    TestBed.tick();
    backend.expectNone(() => true);

    id.set('t1');
    TestBed.tick();
    expect(backend.expectOne(`${BASE}/transactions/t1`).request.method).toBe('GET');
  });

  it('creates, updates, cancels and deletes', () => {
    const body: CreateTransactionRequest = {
      type: 'Rental',
      title: 'Свадба',
      description: null,
      from: '2026-12-24T09:00:00.000Z',
      to: '2026-12-25T09:00:00.000Z',
      locationAddress: null,
      locationLatitude: null,
      locationLongitude: null,
      clientId: null,
      assets: [{ assetId: 'a1', quantity: 2, price: 100 }],
      costs: [{ title: 'Превоз', cost: 30, isIncludedInTotalCost: true }],
    };
    api.create(body).subscribe();
    let req = backend.expectOne(`${BASE}/transactions`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush('t1');

    const update: UpdateTransactionRequest = { ...body };
    delete (update as Partial<CreateTransactionRequest>).type;
    api.update('t1', update).subscribe();
    req = backend.expectOne(`${BASE}/transactions/t1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(update);
    req.flush(null);

    api.cancel('t1').subscribe();
    req = backend.expectOne(`${BASE}/transactions/t1/cancel`);
    expect(req.request.method).toBe('POST');
    req.flush(null);

    api.delete('t1').subscribe();
    req = backend.expectOne(`${BASE}/transactions/t1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
