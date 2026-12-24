import { TenantType } from 'shared/api';

/** Business transaction enums, as strings. `status` is null for types without a from/to range. */
export type TransactionType = 'Rental' | 'Sale' | 'Consumption' | 'Production';
export type TransactionStatus = 'Pending' | 'InProgress' | 'Finished' | 'Canceled';

/** What a transaction is called in the UI: Rental tenants have events, the others transactions. */
export type Noun = 'events' | 'transactions';

export function transactionsNoun(tenantType: TenantType | undefined): Noun {
  return tenantType === 'Rental' ? 'events' : 'transactions';
}

/** Money in the active language, in the tenant's currency when it is an ISO 4217 code, else a plain number. */
export function moneyFormat(lang: string, currency: string | null): Intl.NumberFormat {
  return currency && /^[A-Z]{3}$/.test(currency)
    ? new Intl.NumberFormat(lang, { style: 'currency', currency })
    : new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
}

export interface TransactionAsset {
  assetId: string;
  assetName: string;
  quantity: number;
  price: number;
}

export interface TransactionCostItem {
  id: string;
  title: string;
  cost: number;
  isIncludedInTotalCost: boolean;
}

/**
 * `GET /transactions/{id}`, `GET /transactions` and `GET /transactions/by-date-range` item, and
 * `GET /clients/{id}/transactions` item (unordered). `from`/`to` are UTC; `status` is null for types without a from/to
 * range. `chargedTotal` = assets + included costs, `netBalance` = chargedTotal − all costs. `clientName` is null
 * without a client or when the client was deleted.
 */
export interface Transaction {
  id: string;
  type: TransactionType;
  title: string;
  description: string | null;
  from: string | null;
  to: string | null;
  locationAddress: string | null;
  locationLatitude: number | null;
  locationLongitude: number | null;
  clientId: string | null;
  status: TransactionStatus | null;
  assets: TransactionAsset[];
  costs: TransactionCostItem[];
  chargedTotal: number;
  netBalance: number;
  clientName: string | null;
}

export const TRANSACTION_TYPES: readonly TransactionType[] = [
  'Rental',
  'Sale',
  'Consumption',
  'Production',
];

/** The repeated `types` query param (a string when given once): known types, in this order, without duplicates. */
export function readTypes(value: string | string[] | undefined): TransactionType[] {
  const values = [value ?? []].flat();
  return TRANSACTION_TYPES.filter((t) => values.includes(t));
}

/** The `types` query param after (de)selecting one type; null removes it (all types). */
export function toggleType(
  types: TransactionType[],
  type: TransactionType,
  selected: boolean,
): TransactionType[] | null {
  const next = TRANSACTION_TYPES.filter((t) => (t === type ? selected : types.includes(t)));
  return next.length > 0 ? next : null;
}
