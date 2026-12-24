import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs';
import { LanguageService } from 'shared/core';
import { ConfirmDialog, ConfirmDialogData, LocalDatePipe, Notifier } from 'shared/ui';
import { Client } from '../../../core/business/business.models';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import { moneyFormat, Transaction, transactionsNoun } from '../../../core/tenant/transactions';
import { ClientDialog } from '../components/client-dialog';
import { sortByDateDesc } from '../data/client-list';
import { ClientsApi } from '../data/clients.api';

/** Contact info of one client with edit/delete, and all of the client's transactions (newest first). */
@Component({
  selector: 'app-client-detail-page',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
    LocalDatePipe,
  ],
  templateUrl: './client-detail-page.html',
  styleUrl: './client-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ClientDetailPage {
  private readonly api = inject(ClientsApi);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly language = inject(LanguageService);
  private readonly tenant = inject(CurrentTenant).resource;

  readonly id = input.required<string>();

  protected readonly client = this.api.detailResource(() => this.id());
  protected readonly transactions = this.api.transactionsResource(() => this.id());
  protected readonly notFound = computed(() => {
    const error = this.client.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
  protected readonly rows = computed(() =>
    sortByDateDesc(this.transactions.hasValue() ? this.transactions.value() : []),
  );
  protected readonly columns = ['title', 'from', 'status', 'chargedTotal', 'netBalance'];
  protected readonly noun = computed(() =>
    transactionsNoun(this.tenant.hasValue() ? this.tenant.value().type : undefined),
  );
  protected readonly money = computed(() =>
    moneyFormat(
      this.language.active(),
      this.tenant.hasValue() ? this.tenant.value().currency : null,
    ),
  );
  protected readonly busy = signal(false);

  protected open(t: Transaction): void {
    void this.router.navigate(['/events', t.id]);
  }

  protected edit(client: Client): void {
    this.dialog
      .open(ClientDialog, { data: client, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved?: boolean) => saved && this.client.reload());
  }

  protected remove(client: Client): void {
    // The client's transactions keep existing without a client, so the user is warned how many lose it. Delete is
    // enabled only once they have loaded, so the count is never unknown here.
    const count = this.rows().length;
    const data: ConfirmDialogData = {
      title: 'clients.delete.title',
      message: `clients.delete.${count > 0 ? 'withTransactions' : 'message'}.${this.noun()}`,
      confirm: 'common.delete',
      params: { name: client.name, count },
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busy.set(true);
          return this.api.delete(client.id);
        }),
      )
      .subscribe({
        next: () => {
          this.notifier.success('clients.delete.done', { name: client.name });
          void this.router.navigate(['/clients']);
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.notifier.error(error);
        },
      });
  }
}
