import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { BusinessApi } from './business.api';

describe('BusinessApi', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('requests the clients, the active assets and the transaction types without params', () => {
    const api = TestBed.inject(BusinessApi);
    TestBed.runInInjectionContext(() => {
      api.clientsResource();
      api.assetsResource();
      api.transactionTypesResource();
    });
    TestBed.tick();
    for (const path of ['clients', 'assets', 'statistics/types']) {
      const req = backend.expectOne(`http://api/business/${path}`);
      expect(req.request.method).toBe('GET');
      expect(req.request.params.keys()).toEqual([]);
      req.flush([]);
    }
  });
});
