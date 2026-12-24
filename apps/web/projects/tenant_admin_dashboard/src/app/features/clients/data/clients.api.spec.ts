import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { ClientsApi } from './clients.api';
import { ClientRequest } from './clients.models';

const BASE = 'http://api/business/clients';

describe('ClientsApi', () => {
  let api: ClientsApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    api = TestBed.inject(ClientsApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it("requests the client and the client's transactions, again when the id changes", () => {
    const id = signal('c1');
    TestBed.runInInjectionContext(() => {
      api.detailResource(id);
      api.transactionsResource(id);
    });
    TestBed.tick();
    backend.expectOne(`${BASE}/c1`).flush({});
    backend.expectOne(`${BASE}/c1/transactions`).flush([]);

    id.set('c2');
    TestBed.tick();
    backend.expectOne(`${BASE}/c2`).flush({});
    backend.expectOne(`${BASE}/c2/transactions`).flush([]);
  });

  it('creates, updates and deletes a client', () => {
    const body: ClientRequest = {
      name: 'Ана',
      phoneNumber: '060',
      email: 'ana@x.rs',
      locationAddress: 'Београд',
      locationLatitude: 44.8,
      locationLongitude: 20.4,
      description: null,
    };
    api.create(body).subscribe();
    let req = backend.expectOne(BASE);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush('id');

    api.update('c1', body).subscribe();
    req = backend.expectOne(`${BASE}/c1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    req.flush(null);

    api.delete('c1').subscribe();
    req = backend.expectOne(`${BASE}/c1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
