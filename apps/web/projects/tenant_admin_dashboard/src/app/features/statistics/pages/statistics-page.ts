import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { Chart } from 'shared/ui/chart';
import { BusinessApi } from '../../../core/business/business.api';
import { addDays } from '../../../core/dates/dates';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import {
  moneyFormat,
  readTypes,
  toggleType,
  TRANSACTION_TYPES,
  TransactionType,
  transactionsNoun,
} from '../../../core/tenant/transactions';
import { AssetsTable } from '../components/assets-table';
import { KpiCards } from '../components/kpi-cards';
import { PeriodBars } from '../components/period-bars';
import { PeriodFilter } from '../components/period-filter';
import { TransactionsTable } from '../components/transactions-table';
import { GroupBy, periodRange, readPeriod } from '../data/period';
import { StatisticsApi, StatisticsQuery } from '../data/statistics.api';
import {
  eventsKpis,
  KpiFormats,
  overviewKpis,
  periodBars,
  readStatus,
  readTab,
  StatusFilter,
  Tab,
  TABS,
} from '../data/statistics';

const AXIS_LABEL: Record<GroupBy, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short' },
  week: { day: 'numeric', month: 'short' },
  month: { month: 'short', year: '2-digit' },
};

const sameQuery = (a: StatisticsQuery, b: StatisticsQuery) =>
  a.from === b.from && a.to === b.to && a.types.join() === b.types.join();

/**
 * Statistics of all transaction types for a period, in tabs. Query params: `period`, `from`, `to`, `groupBy` (default
 * this year), `tab` (default overview), `status` (events table filter) and the repeated `types` (default all).
 * Each tab requests only its own data, while it is open.
 */
@Component({
  selector: 'app-statistics-page',
  imports: [
    AssetsTable,
    Chart,
    KpiCards,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatTabsModule,
    PeriodBars,
    PeriodFilter,
    RouterLink,
    TransactionsTable,
    TranslocoPipe,
  ],
  templateUrl: './statistics-page.html',
  styleUrl: './statistics-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class StatisticsPage {
  private readonly router = inject(Router);
  private readonly api = inject(StatisticsApi);
  private readonly language = inject(LanguageService);
  private readonly revenueLabel = translateSignal('statistics.kpi.charged');
  private readonly costsLabel = translateSignal('statistics.kpi.costs');
  private readonly netLabel = translateSignal('statistics.kpi.net');
  private readonly uncategorizedLabel = translateSignal('statistics.uncategorized');

  // Router input binding sets absent query params to `undefined`; readPeriod applies the defaults.
  readonly period = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly groupBy = input<string>();
  readonly tab = input<string>();
  readonly status = input<string>();
  readonly types = input<string | string[]>();

  protected readonly tabs = TABS;
  protected readonly typeOptions = TRANSACTION_TYPES;
  protected readonly activeTab = computed(() => readTab(this.tab()));
  protected readonly statusFilter = computed(() => readStatus(this.status()));
  protected readonly selectedTypes = computed(() => readTypes(this.types()), {
    equal: (a, b) => a.join() === b.join(),
  });

  private readonly today = new Date();
  protected readonly selected = computed(() =>
    readPeriod(
      { period: this.period(), from: this.from(), to: this.to(), groupBy: this.groupBy() },
      this.today,
    ),
  );
  // Changing only the grouping does not refetch the summary, the assets and the transactions.
  private readonly query = computed<StatisticsQuery>(
    () => ({ ...periodRange(this.selected()), types: this.selectedTypes() }),
    { equal: sameQuery },
  );
  private readonly queryFor = (...tabs: Tab[]) =>
    computed(() => (tabs.includes(this.activeTab()) ? this.query() : undefined));

  protected readonly summary = this.api.summaryResource(this.queryFor('overview', 'events'));
  protected readonly timeseries = this.api.timeseriesResource(
    this.queryFor('overview', 'events'),
    computed(() => this.selected().groupBy),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  );
  protected readonly assets = this.api.assetsResource(this.queryFor('assets'));
  protected readonly transactions = this.api.transactionsResource(this.queryFor('events'));
  private readonly tenant = inject(CurrentTenant).resource;

  protected readonly noun = computed(() =>
    transactionsNoun(this.tenant.hasValue() ? this.tenant.value().type : undefined),
  );

  private readonly tenantTypes = inject(BusinessApi).transactionTypesResource();
  /** The type chips: shown when the tenant has more than one type, or while a type filter is on (to clear it). */
  protected readonly typeChips = computed(() => {
    const selected = this.selectedTypes();
    const known = this.tenantTypes.hasValue() ? this.tenantTypes.value() : [];
    return known.length > 1 || selected.length > 0
      ? this.typeOptions.filter((t) => known.includes(t) || selected.includes(t))
      : [];
  });

  protected readonly rangeLabel = computed(() => {
    const { start, end } = this.selected();
    return new Intl.DateTimeFormat(this.language.active(), {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    }).formatRange(start, addDays(end, -1));
  });

  private readonly kpiFormats = computed<KpiFormats>(() => {
    const lang = this.language.active();
    return {
      money: this.money(),
      count: new Intl.NumberFormat(lang),
      percent: new Intl.NumberFormat(lang, {
        style: 'percent',
        maximumFractionDigits: 1,
        signDisplay: 'exceptZero',
      }),
    };
  });
  protected readonly overviewCards = computed(() =>
    this.summary.hasValue()
      ? overviewKpis(this.summary.value(), this.kpiFormats(), this.noun())
      : undefined,
  );
  protected readonly eventsCards = computed(() =>
    this.summary.hasValue()
      ? eventsKpis(this.summary.value(), this.kpiFormats(), this.noun())
      : undefined,
  );
  protected readonly bars = computed(() =>
    periodBars(this.timeseries.hasValue() ? this.timeseries.value() : []),
  );

  protected readonly categoryTotal = computed(() =>
    this.assets.hasValue()
      ? this.assets.value().categories.reduce((sum, c) => sum + c.revenue, 0)
      : 0,
  );

  private readonly groupByLabel = translateSignal(
    computed(() => `statistics.groupBy.${this.selected().groupBy}`),
  );
  protected readonly timeseriesLabel = translateSignal(
    'statistics.chart.timeseries',
    computed(() => {
      const { start, end } = this.selected();
      const dates = new Intl.DateTimeFormat(this.language.active(), { dateStyle: 'medium' });
      return {
        groupBy: this.groupByLabel().toLowerCase(),
        range: dates.formatRange(start, addDays(end, -1)),
      };
    }),
  );
  protected readonly categoryLabel = translateSignal(
    'statistics.chart.byCategory',
    computed(() => {
      const money = this.money();
      const categories = this.assets.hasValue() ? this.assets.value().categories : [];
      return {
        items: categories
          .map((c) => `${c.categoryName ?? this.uncategorizedLabel()} ${money.format(c.revenue)}`)
          .join(', '),
      };
    }),
  );

  protected readonly failed = computed(
    () =>
      !!(
        this.summary.error() ||
        this.timeseries.error() ||
        this.assets.error() ||
        this.transactions.error()
      ),
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );

  protected readonly timeseriesOptions = computed(() => {
    const buckets = this.timeseries.hasValue() ? this.timeseries.value() : [];
    const lang = this.language.active();
    const label = new Intl.DateTimeFormat(lang, AXIS_LABEL[this.selected().groupBy]);
    const axis = new Intl.NumberFormat(lang, { notation: 'compact' });
    const money = this.money();
    const bar = { type: 'bar', barMaxWidth: 24, itemStyle: { borderRadius: [4, 4, 0, 0] } };
    return {
      tooltip: { trigger: 'axis', valueFormatter: (value: unknown) => money.format(Number(value)) },
      legend: { bottom: 0 },
      grid: { left: 16, right: 16, top: 16, bottom: 48 },
      xAxis: { type: 'category', data: buckets.map((b) => label.format(new Date(b.periodStart))) },
      yAxis: { type: 'value', axisLabel: { formatter: (value: number) => axis.format(value) } },
      series: [
        { ...bar, name: this.revenueLabel(), data: buckets.map((b) => b.revenue) },
        { ...bar, name: this.costsLabel(), data: buckets.map((b) => b.costs) },
        { type: 'line', name: this.netLabel(), data: buckets.map((b) => b.net) },
      ],
    };
  });

  protected readonly categoryOptions = computed(() => {
    const categories = this.assets.hasValue() ? this.assets.value().categories : [];
    const money = this.money();
    return {
      tooltip: { trigger: 'item', valueFormatter: (value: unknown) => money.format(Number(value)) },
      legend: { type: 'scroll', bottom: 0 },
      series: [
        {
          type: 'pie',
          name: this.revenueLabel(),
          radius: ['55%', '78%'],
          center: ['50%', '45%'],
          label: { show: false },
          data: categories.map((c) => ({
            name: c.categoryName ?? this.uncategorizedLabel(),
            value: c.revenue,
          })),
        },
      ],
    };
  });

  protected navigate(params: Record<string, string | string[] | null>): void {
    // A history entry per change, so back/forward walk through the periods.
    void this.router.navigate([], { queryParams: params, queryParamsHandling: 'merge' });
  }

  protected setStatus(status: StatusFilter | null): void {
    this.navigate({ status });
  }

  protected setType(type: TransactionType, selected: boolean): void {
    this.navigate({ types: toggleType(this.selectedTypes(), type, selected) });
  }

  protected retry(): void {
    for (const resource of [this.summary, this.timeseries, this.assets, this.transactions]) {
      if (resource.error()) resource.reload();
    }
  }
}
