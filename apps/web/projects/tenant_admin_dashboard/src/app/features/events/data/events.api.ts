import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { PagedResult } from '../../../core/paging/paging';
import { Transaction, TransactionStatus, TransactionType } from '../../../core/tenant/transactions';
import { CreateTransactionRequest, UpdateTransactionRequest } from './events.models';

/** `page` is 1-based; `from`/`to` are UTC instants (`to` exclusive) on the start date. Empty values are left out. */
export interface EventsQuery {
  page: number;
  pageSize: number;
  search: string;
  from: string | null;
  to: string | null;
  status: TransactionStatus | null;
  types: TransactionType[];
  clientId: string | null;
}

/**
 * Business `/transactions` endpoints. Resource factories must be called in an injection
 * context; a query of `undefined` keeps the resource idle (no request).
 */
@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/business/transactions`;

  listResource(query: () => EventsQuery | undefined) {
    return httpResource<PagedResult<Transaction>>(() => {
      const q = query();
      if (!q) return undefined;
      const { page, pageSize, search, from, to, status, types, clientId } = q;
      // `types` is repeated (`types=Rental&types=Sale`).
      return {
        url: this.url,
        params: {
          page,
          pageSize,
          ...(search && { search }),
          ...(from && { from }),
          ...(to && { to }),
          ...(status && { status }),
          ...(types.length > 0 && { types }),
          ...(clientId && { clientId }),
        },
      };
    });
  }

  /** Transactions with both dates that overlap `[from, to]` (UTC, inclusive), cancelled ones too. */
  rangeResource(range: () => { from: string; to: string } | undefined) {
    return httpResource<Transaction[]>(() => {
      const r = range();
      return r && { url: `${this.url}/by-date-range`, params: r };
    });
  }

  detailResource(id: () => string | undefined) {
    return httpResource<Transaction>(() => {
      const value = id();
      return value && `${this.url}/${value}`;
    });
  }

  create(body: CreateTransactionRequest) {
    return this.http.post<string>(this.url, body);
  }

  update(id: string, body: UpdateTransactionRequest) {
    return this.http.put<void>(`${this.url}/${id}`, body);
  }

  cancel(id: string) {
    return this.http.post<void>(`${this.url}/${id}/cancel`, null);
  }

  delete(id: string) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
