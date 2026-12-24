import { httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { TransactionType } from '../tenant/transactions';
import { Asset, Client } from './business.models';

/** Business lists used by more than one feature. Resource factories must be called in an injection context. */
@Injectable({ providedIn: 'root' })
export class BusinessApi {
  private readonly url = `${inject(API_BASE_URL)}/business`;

  clientsResource() {
    return httpResource<Client[]>(() => `${this.url}/clients`);
  }

  /** The active assets (removed ones are left out). */
  assetsResource() {
    return httpResource<Asset[]>(() => `${this.url}/assets`);
  }

  /** The transaction types the tenant has (not cancelled, with a date, over all time). */
  transactionTypesResource() {
    return httpResource<TransactionType[]>(() => `${this.url}/statistics/types`);
  }
}
