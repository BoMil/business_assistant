import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs';
import { TenantUser } from 'shared/api';
import { ConfirmDialog, ConfirmDialogData, LocalDatePipe, Notifier, UserAvatar } from 'shared/ui';
import { AuthService } from '../../../core/auth/auth.service';
import { ChangeRoleDialog } from '../components/change-role-dialog';
import { userActions } from '../data/user-permissions';
import { UsersApi } from '../data/users.api';

@Component({
  selector: 'app-user-detail-page',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslocoPipe, LocalDatePipe, UserAvatar],
  templateUrl: './user-detail-page.html',
  styleUrl: './user-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class UserDetailPage {
  private readonly api = inject(UsersApi);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);

  readonly id = input.required<string>();

  protected readonly user = this.api.detailResource(() => this.id());
  protected readonly notFound = computed(() => {
    const error = this.user.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
  protected readonly isSelf = computed(() => this.auth.user()?.id === this.id());
  protected readonly actions = computed(() => {
    const caller = this.auth.user();
    return caller && this.user.hasValue() ? userActions(caller, this.user.value()) : null;
  });
  protected readonly busy = signal(false);

  protected toggleActive(user: TenantUser): void {
    const deactivate = user.isActive;
    const params = { name: `${user.firstName} ${user.lastName}` };
    const data: ConfirmDialogData = deactivate
      ? {
          title: 'users.status.deactivateTitle',
          message: 'users.status.deactivateMessage',
          confirm: 'users.status.deactivate',
          params,
          destructive: true,
        }
      : {
          title: 'users.status.activateTitle',
          message: 'users.status.activateMessage',
          confirm: 'users.status.activate',
          params,
        };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => {
          this.busy.set(true);
          return this.api.setActive(user.id, !deactivate);
        }),
      )
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.notifier.success(
            deactivate ? 'users.status.deactivated' : 'users.status.activated',
            params,
          );
          this.user.reload();
        },
        error: (error: unknown) => {
          this.busy.set(false);
          this.notifier.error(error);
        },
      });
  }

  protected changeRole(user: TenantUser): void {
    this.dialog
      .open(ChangeRoleDialog, { data: user, width: '440px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((changed?: boolean) => changed && this.user.reload());
  }
}
