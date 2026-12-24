import { TransactionType } from '../../../core/tenant/transactions';

/** Request bodies of the Business `/transactions` endpoints. Responses are `Transaction` (clients feature). */

export interface TransactionAssetRequest {
  assetId: string;
  quantity: number;
  price: number;
}

export interface TransactionCostRequest {
  title: string;
  cost: number;
  isIncludedInTotalCost: boolean;
}

/**
 * `PUT /transactions/{id}` body. `assets` and `costs` replace the existing ones. The location is set only when address,
 * latitude and longitude all are; `from`/`to` are UTC instants.
 */
export interface UpdateTransactionRequest {
  title: string;
  description: string | null;
  from: string | null;
  to: string | null;
  locationAddress: string | null;
  locationLatitude: number | null;
  locationLongitude: number | null;
  clientId: string | null;
  assets: TransactionAssetRequest[];
  costs: TransactionCostRequest[];
}

/** `POST /transactions` body; the type cannot be changed later. */
export interface CreateTransactionRequest extends UpdateTransactionRequest {
  type: TransactionType;
}
