import { HttpClient, httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { Client } from '../../../core/business/business.models';
import { Transaction } from '../../../core/tenant/transactions';
import { ClientRequest } from './clients.models';

/** Business `/clients` endpoints. Resource factories must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class ClientsApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_BASE_URL)}/business/clients`;

  detailResource(id: () => string) {
    return httpResource<Client>(() => `${this.url}/${id()}`);
  }

  transactionsResource(id: () => string) {
    return httpResource<Transaction[]>(() => `${this.url}/${id()}/transactions`);
  }

  create(body: ClientRequest) {
    return this.http.post<string>(this.url, body);
  }

  update(id: string, body: ClientRequest) {
    return this.http.put<void>(`${this.url}/${id}`, body);
  }

  /** Permanent; the client's transactions stay, without a client. */
  delete(id: string) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
