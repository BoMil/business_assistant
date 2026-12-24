import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs';
import { TenantDetail } from 'shared/api';
import { ConfirmDialog, ConfirmDialogData, LocalDatePipe, Notifier, TenantAvatar } from 'shared/ui';
import { TenantFirebase } from '../components/tenant-firebase';
import { TenantSettings } from '../components/tenant-settings';
import { TenantUsers } from '../components/tenant-users';
import { CreatedTenantState, UnfinishedPart } from '../data/create-tenant';
import { TenantsApi } from '../../../core/tenants/tenants.api';

@Component({
  selector: 'app-tenant-detail-page',
  imports: [
    MatButtonModule,
    MatIconModule,
    RouterLink,
    TranslocoPipe,
    LocalDatePipe,
    TenantAvatar,
    TenantFirebase,
    TenantSettings,
    TenantUsers,
  ],
  templateUrl: './tenant-detail-page.html',
  styleUrl: './tenant-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TenantDetailPage {
  private readonly api = inject(TenantsApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);

  readonly id = input.required<string>();

  protected readonly tenant = this.api.detailResource(() => this.id());
  protected readonly notFound = computed(() => {
    const error = this.tenant.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
  private readonly created = inject(Router).currentNavigation()?.extras.state as
    CreatedTenantState | undefined;
  /** Parts the create wizard could not save after the tenant was registered. */
  protected readonly unfinished = signal<UnfinishedPart[]>(this.created?.unfinished ?? []);
  /** The wizard's modules/flags, re-applied to the settings form when saving them failed. */
  protected readonly pendingFeatures = this.created?.unfinished.includes('settings')
    ? { modules: this.created.modules, featureFlags: this.created.featureFlags }
    : null;
  protected readonly changingStatus = signal(false);

  protected finished(part: UnfinishedPart): void {
    this.unfinished.update((parts) => parts.filter((p) => p !== part));
    this.tenant.reload();
  }

  protected toggleActive(tenant: TenantDetail): void {
    const deactivate = tenant.isActive;
    const data: ConfirmDialogData = deactivate
      ? {
          title: 'tenants.status.deactivateTitle',
          message: 'tenants.status.deactivateMessage',
          confirm: 'tenants.status.deactivate',
          params: { name: tenant.name },
          destructive: true,
        }
      : {
          title: 'tenants.status.activateTitle',
          message: 'tenants.status.activateMessage',
          confirm: 'tenants.status.activate',
          params: { name: tenant.name },
        };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.changingStatus.set(true);
          return this.api.setActive(tenant.id, !deactivate);
        }),
      )
      .subscribe({
        next: () => {
          this.changingStatus.set(false);
          this.notifier.success(
            deactivate ? 'tenants.status.deactivated' : 'tenants.status.activated',
            { name: tenant.name },
          );
          this.tenant.reload();
        },
        error: (error: unknown) => {
          this.changingStatus.set(false);
          this.notifier.error(error);
        },
      });
  }
}
