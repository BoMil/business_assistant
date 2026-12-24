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
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged, filter, map, Subject, switchMap } from 'rxjs';
import { LanguageService } from 'shared/core';
import { ConfirmDialog, ConfirmDialogData, Notifier } from 'shared/ui';
import { Asset } from '../../../core/business/business.models';
import { TranslatedPaginatorIntl } from '../../../core/paging/paginator-intl';
import {
  lastPageWhenPastEnd,
  PAGE_SIZES,
  PagedResult,
  readPaging,
} from '../../../core/paging/paging';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import { moneyFormat } from '../../../core/tenant/transactions';
import { ProductDialog } from '../components/product-dialog';
import { InventoryApi } from '../data/inventory.api';

const ALL_COLUMNS = [
  'image',
  'name',
  'category',
  'rentalPrice',
  'salePrice',
  'stockCount',
  'actions',
];
const NARROW_COLUMNS = ['image', 'name', 'stockCount', 'actions'];

/** Server-side paging and search, in query params (`q`, `page`, `pageSize`). Create/edit in a dialog. */
@Component({
  selector: 'app-products-page',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    MatTableModule,
    MatTooltipModule,
    TranslocoPipe,
  ],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
  providers: [{ provide: MatPaginatorIntl, useClass: TranslatedPaginatorIntl }],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ProductsPage {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly api = inject(InventoryApi);
  private readonly language = inject(LanguageService);
  private readonly tenant = inject(CurrentTenant).resource;

  // Router input binding sets absent query params to `undefined`; readPaging applies the defaults.
  readonly q = input<string>();
  readonly page = input<string>();
  readonly pageSize = input<string>();

  protected readonly pageSizes = [...PAGE_SIZES];
  protected readonly priceColumns = ['rentalPrice', 'salePrice'] as const;
  protected readonly paging = computed(() => readPaging(this.page(), this.pageSize()));
  protected readonly assets = this.api.assetsResource(() => ({
    ...this.paging(),
    search: (this.q() ?? '').trim(),
  }));
  /** The last loaded page, kept while the next one loads so the table and paginator do not flicker. */
  protected readonly result = linkedSignal<
    PagedResult<Asset> | undefined,
    PagedResult<Asset> | undefined
  >({
    source: () => (this.assets.hasValue() ? this.assets.value() : undefined),
    computation: (value, previous) => value ?? previous?.value,
  });

  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );
  protected readonly count = computed(() => new Intl.NumberFormat(this.language.active()));

  private readonly search = new Subject<string>();
  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('search');

  constructor() {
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
      const input = this.searchInput().nativeElement;
      const q = this.q() ?? '';
      if (input !== input.ownerDocument.activeElement && input.value.trim() !== q) input.value = q;
    });
    effect(() => {
      const last = this.assets.hasValue()
        ? lastPageWhenPastEnd(this.assets.value(), this.paging().page)
        : null;
      if (last !== null) this.setParams({ page: last > 1 ? String(last) : null });
    });
  }

  protected onSearch(value: string): void {
    this.search.next(value);
  }

  protected pageChange({ pageIndex, pageSize }: PageEvent): void {
    this.setParams({
      page: pageIndex > 0 ? String(pageIndex + 1) : null,
      pageSize: String(pageSize),
    });
  }

  protected edit(asset?: Asset): void {
    this.dialog
      .open(ProductDialog, { data: asset ?? null, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved?: boolean) => saved && this.assets.reload());
  }

  protected remove(asset: Asset): void {
    const data: ConfirmDialogData = {
      title: 'inventory.products.delete.title',
      message: 'inventory.products.delete.message',
      confirm: 'common.delete',
      params: { name: asset.name },
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.removeAsset(asset.id)),
      )
      .subscribe({
        next: () => {
          this.notifier.success('inventory.products.delete.done', { name: asset.name });
          this.assets.reload();
        },
        error: (error: unknown) => this.notifier.error(error),
      });
  }

  private setParams(params: Record<string, string | null | undefined>): void {
    void this.router.navigate([], {
      queryParams: Object.fromEntries(
        Object.entries(params).map(([key, value]) => [key, value || null]),
      ),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
