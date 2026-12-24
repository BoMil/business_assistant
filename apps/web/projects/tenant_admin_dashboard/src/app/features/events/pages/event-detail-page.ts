import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, Observable, switchMap } from 'rxjs';
import { LanguageService } from 'shared/core';
import { ConfirmDialog, ConfirmDialogData, Notifier } from 'shared/ui';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import { moneyFormat, Transaction, transactionsNoun } from '../../../core/tenant/transactions';
import { TotalsBlock } from '../components/totals-block';
import { EventsApi } from '../data/events.api';
import { transactionTotals } from '../data/totals';

/** One event/transaction: details, assets, costs and totals, with edit, cancel and delete. */
@Component({
  selector: 'app-event-detail-page',
  imports: [MatButtonModule, MatIconModule, MatTableModule, RouterLink, TotalsBlock, TranslocoPipe],
  templateUrl: './event-detail-page.html',
  styleUrl: './event-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class EventDetailPage {
  private readonly api = inject(EventsApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly language = inject(LanguageService);
  private readonly tenant = inject(CurrentTenant).resource;

  readonly id = input.required<string>();

  protected readonly transaction = this.api.detailResource(() => this.id());
  protected readonly notFound = computed(() => {
    const error = this.transaction.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
  protected readonly totals = computed(() =>
    this.transaction.hasValue()
      ? transactionTotals(this.transaction.value().assets, this.transaction.value().costs)
      : null,
  );
  protected readonly mapsUrl = computed(() => {
    const t = this.transaction.hasValue() ? this.transaction.value() : null;
    return t && t.locationLatitude !== null && t.locationLongitude !== null
      ? `https://www.google.com/maps/search/?api=1&query=${t.locationLatitude},${t.locationLongitude}`
      : null;
  });
  protected readonly assetColumns = ['assetName', 'quantity', 'price', 'lineTotal'];
  protected readonly costColumns = ['title', 'cost', 'included'];
  protected readonly noun = computed(() =>
    transactionsNoun(this.tenant.hasValue() ? this.tenant.value().type : undefined),
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );
  protected readonly count = computed(() => new Intl.NumberFormat(this.language.active()));
  private readonly dateTime = computed(
    () =>
      new Intl.DateTimeFormat(this.language.active(), { dateStyle: 'medium', timeStyle: 'short' }),
  );
  protected readonly busy = signal(false);

  protected formatDate(value: string): string {
    return this.dateTime().format(new Date(value));
  }

  protected cancel(t: Transaction): void {
    this.confirm(
      t,
      'cancel',
      () => this.api.cancel(t.id),
      () => this.transaction.reload(),
    );
  }

  protected remove(t: Transaction): void {
    this.confirm(
      t,
      'delete',
      () => this.api.delete(t.id),
      () => {
        void this.router.navigate(['/events']);
      },
    );
  }

  /** Confirm dialog `events.<action>.*`, then the request; `done` runs after it succeeds. */
  private confirm(
    t: Transaction,
    action: 'cancel' | 'delete',
    request: () => Observable<void>,
    done: () => void,
  ): void {
    const data: ConfirmDialogData = {
      title: `events.${action}.title.${this.noun()}`,
      message: `events.${action}.message.${this.noun()}`,
      confirm: `events.${action}.confirm.${this.noun()}`,
      params: { title: t.title },
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busy.set(true);
          return request();
        }),
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.notifier.success(`events.${action}.done.${this.noun()}`, { title: t.title });
          done();
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.notifier.error(error);
        },
      });
  }
}
