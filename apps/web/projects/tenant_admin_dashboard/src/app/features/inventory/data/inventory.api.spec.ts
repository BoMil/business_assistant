import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL } from 'shared/core';
import { AssetsQuery, InventoryApi } from './inventory.api';
import { AssetRequest } from './inventory.models';

const BASE = 'http://api/business';

describe('InventoryApi', () => {
  let api: InventoryApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    api = TestBed.inject(InventoryApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function params(req: ReturnType<HttpTestingController['expectOne']>) {
    return Object.fromEntries(req.request.params.keys().map((k) => [k, req.request.params.get(k)]));
  }

  it('requests the page without search when it is empty, and again with it when the query changes', () => {
    const query = signal<AssetsQuery>({ page: 1, pageSize: 20, search: '' });
    TestBed.runInInjectionContext(() => api.assetsResource(query));
    TestBed.tick();
    let req = backend.expectOne((r) => r.url === `${BASE}/assets/paged`);
    expect(req.request.method).toBe('GET');
    expect(params(req)).toEqual({ page: '1', pageSize: '20' });
    req.flush({ items: [] });

    query.set({ page: 3, pageSize: 50, search: 'шатор' });
    TestBed.tick();
    req = backend.expectOne((r) => r.url === `${BASE}/assets/paged`);
    expect(params(req)).toEqual({ page: '3', pageSize: '50', search: 'шатор' });
    req.flush({ items: [] });
  });

  it('creates, updates and removes an asset', () => {
    const body: AssetRequest = {
      name: 'Шатор',
      categoryId: null,
      description: null,
      salePrice: null,
      rentalPrice: 100,
      stockCount: 2,
      imgUrl: null,
    };
    api.createAsset(body).subscribe();
    let req = backend.expectOne(`${BASE}/assets`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush('id');

    api.updateAsset('a1', body).subscribe();
    req = backend.expectOne(`${BASE}/assets/a1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    req.flush(null);

    api.removeAsset('a1').subscribe();
    req = backend.expectOne(`${BASE}/assets/a1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('lists, creates, updates and deletes categories', () => {
    TestBed.runInInjectionContext(() => api.categoriesResource());
    TestBed.tick();
    let req = backend.expectOne(`${BASE}/categories`);
    expect(req.request.method).toBe('GET');
    req.flush([]);

    const body = { name: 'Расвета', imgUrl: null };
    api.createCategory(body).subscribe();
    req = backend.expectOne(`${BASE}/categories`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(body);
    req.flush('id');

    api.updateCategory('c1', body).subscribe();
    req = backend.expectOne(`${BASE}/categories/c1`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    req.flush(null);

    api.deleteCategory('c1').subscribe();
    req = backend.expectOne(`${BASE}/categories/c1`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });
});
