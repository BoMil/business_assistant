import { httpResource } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { API_BASE_URL } from 'shared/core';
import { TransactionType } from '../../../core/tenant/transactions';
import {
  AssetsStatistics,
  EventsSummary,
  EventsTimeseriesBucket,
  TransactionsStatistics,
} from './statistics.models';
import { GroupBy } from './period';

/** UTC instants, `to` exclusive. No `types` means all transaction types. */
export interface StatisticsQuery {
  from: string;
  to: string;
  types: TransactionType[];
}

/**
 * Business `/statistics` endpoints. Resource factories must be called in an injection context; a query of `undefined`
 * keeps the resource idle (no request).
 */
@Injectable({ providedIn: 'root' })
export class StatisticsApi {
  private readonly url = `${inject(API_BASE_URL)}/business/statistics`;

  summaryResource(query: () => StatisticsQuery | undefined) {
    return httpResource<EventsSummary>(() => this.request('events/summary', query()));
  }

  /** `timeZone` is the IANA zone the buckets are calendar days/weeks/months in. */
  timeseriesResource(
    query: () => StatisticsQuery | undefined,
    groupBy: () => GroupBy,
    timeZone: string,
  ) {
    return httpResource<EventsTimeseriesBucket[]>(() =>
      this.request('events/timeseries', query(), { groupBy: groupBy(), timeZone }),
    );
  }

  assetsResource(query: () => StatisticsQuery | undefined) {
    return httpResource<AssetsStatistics>(() => this.request('assets', query()));
  }

  transactionsResource(query: () => StatisticsQuery | undefined) {
    return httpResource<TransactionsStatistics>(() => this.request('transactions', query()));
  }

  private request(
    path: string,
    query: StatisticsQuery | undefined,
    extra: Record<string, string> = {},
  ) {
    if (!query) return undefined;
    const { types, ...range } = query;
    // `types` is repeated (`types=Rental&types=Sale`); left out when empty.
    return {
      url: `${this.url}/${path}`,
      params: { ...range, ...extra, ...(types.length > 0 && { types }) },
    };
  }
}
