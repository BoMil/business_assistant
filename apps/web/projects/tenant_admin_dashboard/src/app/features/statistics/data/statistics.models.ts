/**
 * DTOs of the Business `/statistics` endpoints. Every endpoint takes an optional repeated `types` param; without it all
 * transaction types count. Cancelled transactions are left out of the amounts and only counted in `cancelledCount`.
 */

import { TransactionStatus, TransactionType } from '../../../core/tenant/transactions';

/**
 * Revenue = charged to the client (assets + included costs), costs = all costs, net = revenue − costs.
 * `assetsValue` = Σ quantity × price; `includedCosts` / `notIncludedCosts` split the costs by whether they are charged.
 */
export interface EventsPeriodTotals {
  revenue: number;
  costs: number;
  net: number;
  eventCount: number;
  cancelledCount: number;
  assetsValue: number;
  includedCosts: number;
  notIncludedCosts: number;
  finished: FinishedTotals;
}

/** The non-cancelled transactions of the period that are already over (`to` before now). */
export interface FinishedTotals {
  eventCount: number;
  revenue: number;
  net: number;
}

/** `GET /statistics/events/summary`. `previous` is the same-length period right before `from`. */
export interface EventsSummary extends EventsPeriodTotals {
  previous: EventsPeriodTotals;
}

/** `GET /statistics/events/timeseries` item. `periodStart` is the UTC instant the local bucket starts at. */
export interface EventsTimeseriesBucket {
  periodStart: string;
  revenue: number;
  costs: number;
  net: number;
  eventCount: number;
}

/** Revenue here is Σ quantity × price only. */
export interface AssetStatistics {
  assetId: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  eventCount: number;
  quantity: number;
  revenue: number;
}

/** A null `categoryId` groups the assets without a category. */
export interface CategoryStatistics {
  categoryId: string | null;
  categoryName: string | null;
  revenue: number;
  quantity: number;
}

/** `GET /statistics/assets`, both lists sorted by revenue descending. */
export interface AssetsStatistics {
  assets: AssetStatistics[];
  categories: CategoryStatistics[];
}

export interface TransactionCost {
  title: string;
  cost: number;
  isIncludedInTotalCost: boolean;
}

/**
 * `GET /statistics/transactions` item. `from`/`to` are UTC; `status` is null for types without a from/to range.
 * Revenue = assetsValue + included costs, costsTotal = all costs, net = revenue − costsTotal. Cancelled ones come with
 * status `Canceled`.
 */
export interface TransactionStatistics {
  id: string;
  title: string;
  type: TransactionType;
  from: string;
  to: string | null;
  status: TransactionStatus | null;
  clientId: string | null;
  clientName: string | null;
  assetsValue: number;
  costs: TransactionCost[];
  revenue: number;
  costsTotal: number;
  net: number;
}

/** `GET /statistics/transactions`, sorted by `from` descending. */
export interface TransactionsStatistics {
  items: TransactionStatistics[];
}
