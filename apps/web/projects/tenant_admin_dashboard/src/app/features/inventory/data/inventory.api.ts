import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { Asset } from '../../../core/business/business.models';
import { PagedResult } from '../../../core/paging/paging';
import { AssetRequest, Category, CategoryRequest } from './inventory.models';

/** `page` is 1-based; an empty `search` is left out. */
export interface AssetsQuery {
  page: number;
  pageSize: number;
  search: string;
}

/** Business `/assets` and `/categories` endpoints. Resource factories must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class InventoryApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/business`;

  assetsResource(query: () => AssetsQuery) {
    return httpResource<PagedResult<Asset>>(() => {
      const { page, pageSize, search } = query();
      return {
        url: `${this.url}/assets/paged`,
        params: { page, pageSize, ...(search && { search }) },
      };
    });
  }

  createAsset(body: AssetRequest) {
    return this.http.post<string>(`${this.url}/assets`, body);
  }

  updateAsset(id: string, body: AssetRequest) {
    return this.http.put<void>(`${this.url}/assets/${id}`, body);
  }

  /** Soft remove: the asset leaves the inventory, existing transactions keep it. */
  removeAsset(id: string) {
    return this.http.delete<void>(`${this.url}/assets/${id}`);
  }

  categoriesResource() {
    return httpResource<Category[]>(() => `${this.url}/categories`);
  }

  createCategory(body: CategoryRequest) {
    return this.http.post<string>(`${this.url}/categories`, body);
  }

  updateCategory(id: string, body: CategoryRequest) {
    return this.http.put<void>(`${this.url}/categories/${id}`, body);
  }

  /** Its assets stay, without a category. */
  deleteCategory(id: string) {
    return this.http.delete<void>(`${this.url}/categories/${id}`);
  }
}
