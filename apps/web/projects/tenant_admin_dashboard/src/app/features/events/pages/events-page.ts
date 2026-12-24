import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatChipsModule } from '@angular/material/chips';
import { DateAdapter, provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged, map, Subject } from 'rxjs';
import { LanguageService } from 'shared/core';
import { BusinessApi } from '../../../core/business/business.api';
import { filterClients } from '../../../core/business/clients';
import { formatLocalDate } from '../../../core/dates/dates';
import { TranslatedPaginatorIntl } from '../../../core/paging/paginator-intl';
import {
  lastPageWhenPastEnd,
  PAGE_SIZES,
  PagedResult,
  readPaging,
} from '../../../core/paging/paging';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import {
  moneyFormat,
  readTypes,
  toggleType,
  Transaction,
  TRANSACTION_TYPES,
  TransactionType,
  transactionsNoun,
} from '../../../core/tenant/transactions';
import { EventsCalendar } from '../components/events-calendar';
import { Month, monthParam, monthRange, readMonth } from '../data/calendar';
import {
  dateRangeLabel,
  MAX_DATE,
  MIN_DATE,
  readPeriod,
  readStatus,
  readView,
  STATUSES,
} from '../data/event-list';
import { EventsApi } from '../data/events.api';

const ALL_COLUMNS = ['title', 'date', 'client', 'status', 'chargedTotal', 'netBalance'];
const NARROW_COLUMNS = ['title', 'date', 'status'];

/**
 * Events/transactions as a server-paged table with filters, or as a month calendar. Query params: `view`
 * (`calendar`, default table), `q`, `from`, `to` (inclusive local dates), `status`, `clientId`, repeated `types`,
 * `page`, `pageSize`, and `month` (`YYYY-MM`) for the calendar. Only the open view requests its data.
 */
@Component({
  selector: 'app-events-page',
  imports: [
    EventsCalendar,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatChipsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './events-page.html',
  styleUrl: './events-page.scss',
  providers: [
    provideNativeDateAdapter(),
    { provide: MatPaginatorIntl, useClass: TranslatedPaginatorIntl },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EventsPage {
  private readonly router = inject(Router);
  private readonly api = inject(EventsApi);
  private readonly language = inject(LanguageService);
  private readonly tenant = inject(CurrentTenant).resource;

  // Router input binding sets absent query params to `undefined`; the read* helpers apply the defaults.
  readonly view = input<string>();
  readonly q = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly status = input<string>();
  readonly clientId = input<string>();
  readonly types = input<string | string[]>();
  readonly page = input<string>();
  readonly pageSize = input<string>();
  readonly month = input<string>();

  protected readonly statuses = STATUSES;
  protected readonly pageSizes = [...PAGE_SIZES];
  protected readonly activeView = computed(() => readView(this.view()));
  protected readonly paging = computed(() => readPaging(this.page(), this.pageSize()));
  protected readonly period = computed(() => readPeriod(this.from(), this.to()));
  protected readonly statusFilter = computed(() => readStatus(this.status()));
  protected readonly selectedTypes = computed(() => readTypes(this.types()), {
    equal: (a, b) => a.join() === b.join(),
  });
  private readonly today = new Date();
  protected readonly visibleMonth = computed(() => readMonth(this.month(), this.today), {
    equal: (a, b) => a.year === b.year && a.month === b.month,
  });

  protected readonly list = this.api.listResource(() =>
    this.activeView() === 'table'
      ? {
          ...this.paging(),
          search: (this.q() ?? '').trim(),
          from: this.period().from,
          to: this.period().to,
          status: this.statusFilter(),
          types: this.selectedTypes(),
          clientId: this.clientId() || null,
        }
      : undefined,
  );
  /** The last loaded page, kept while the next one loads so the table and paginator do not flicker. */
  protected readonly result = linkedSignal<
    PagedResult<Transaction> | undefined,
    PagedResult<Transaction> | undefined
  >({
    source: () => (this.list.hasValue() ? this.list.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });
  protected readonly range = this.api.rangeResource(() =>
    this.activeView() === 'calendar' ? monthRange(this.visibleMonth()) : undefined,
  );

  private readonly business = inject(BusinessApi);
  private readonly clientsResource = this.business.clientsResource();
  protected readonly clients = computed(() =>
    filterClients(
      this.clientsResource.hasValue() ? this.clientsResource.value() : [],
      undefined,
      this.language.active(),
    ),
  );

  private readonly tenantTypes = this.business.transactionTypesResource();
  /** The type chips: shown when the tenant has more than one type, or while a type filter is on (to clear it). */
  protected readonly typeChips = computed(() => {
    const selected = this.selectedTypes();
    const known = this.tenantTypes.hasValue() ? this.tenantTypes.value() : [];
    return known.length > 1 || selected.length > 0
      ? TRANSACTION_TYPES.filter((t) => known.includes(t) || selected.includes(t))
      : [];
  });

  protected readonly noun = computed(() =>
    transactionsNoun(this.tenant.hasValue() ? this.tenant.value().type : undefined),
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );
  private readonly dateFormat = computed(
    () => new Intl.DateTimeFormat(this.language.active(), { dateStyle: 'medium' }),
  );
  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );

  protected readonly rangeForm = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null),
  });
  protected readonly minDate = MIN_DATE;
  protected readonly maxDate = MAX_DATE;

  private readonly search = new Subject<string>();
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('search');

  constructor() {
    const adapter = inject(DateAdapter);
    effect(() => adapter.setLocale(this.language.active()));
    this.search
      .pipe(
        map((q) => q.trim()),
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      )
      .subscribe((q) => this.setParams({ q, page: null }));
    // The box follows the URL (reload, back/forward), but never overwrites what the user is typing.
    effect(() => {
      const input = this.searchInput()?.nativeElement;
      const q = this.q() ?? '';
      if (input && input !== input.ownerDocument.activeElement && input.value.trim() !== q) {
        input.value = q;
      }
    });
    // The picker shows the period from the URL.
    effect(() => {
      const { start, last } = this.period();
      this.rangeForm.setValue({ start, end: last }, { emitEvent: false });
    });
    effect(() => {
      const last = this.list.hasValue()
        ? lastPageWhenPastEnd(this.list.value(), this.paging().page)
        : null;
      if (last !== null) this.setParams({ page: last > 1 ? String(last) : null });
    });
  }

  protected dateRange(t: Transaction): string | null {
    return dateRangeLabel(t.from, t.to, this.dateFormat());
  }

  protected onSearch(value: string): void {
    this.search.next(value);
  }

  /** Applies a complete range (or a cleared one); a half-picked range waits for its end. */
  protected applyRange(): void {
    const { start, end } = this.rangeForm.getRawValue();
    if (!!start !== !!end || this.rangeForm.invalid) return;
    this.setParams({
      from: start ? formatLocalDate(start) : null,
      to: end ? formatLocalDate(end) : null,
      page: null,
    });
  }

  protected clearRange(): void {
    this.setParams({ from: null, to: null, page: null });
  }

  protected setType(type: TransactionType, selected: boolean): void {
    this.setParams({ types: toggleType(this.selectedTypes(), type, selected), page: null });
  }

  protected setMonth(month: Month): void {
    this.setParams({ month: monthParam(month) });
  }

  protected pageChange({ pageIndex, pageSize }: PageEvent): void {
    this.setParams({
      page: pageIndex > 0 ? String(pageIndex + 1) : null,
      pageSize: String(pageSize),
    });
  }

  protected open(t: Transaction): void {
    void this.router.navigate(['/events', t.id]);
  }

  protected setParams(params: Record<string, string | string[] | null | undefined>): void {
    void this.router.navigate([], {
      queryParams: Object.fromEntries(
        Object.entries(params).map(([key, value]) => [key, value || null]),
      ),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
