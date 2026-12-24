import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { AddUserDialog, AddUserDialogData, LocalDatePipe, UserAvatar } from 'shared/ui';
import { TenantsApi } from '../../../core/tenants/tenants.api';

const ALL_COLUMNS = ['name', 'email', 'phoneNumber', 'role', 'isActive', 'createdAt'];
const NARROW_COLUMNS = ['name', 'role', 'isActive'];

/** The tenant's users with an "Add user" dialog. */
@Component({
  selector: 'app-tenant-users',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatTableModule,
    TranslocoPipe,
    LocalDatePipe,
    UserAvatar,
  ],
  templateUrl: './tenant-users.html',
  styleUrl: './tenant-users.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantUsers {
  private readonly dialog = inject(MatDialog);
  private readonly api = inject(TenantsApi);

  readonly tenantId = input.required<string>();

  protected readonly users = this.api.usersResource(() => this.tenantId());
  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );

  protected add(): void {
    const data: AddUserDialogData = {
      // The Owner comes with the tenant; further Owners are added by an Owner in the tenant portal.
      roles: ['Admin', 'Member'],
      add: (body) => this.api.addUser(this.tenantId(), body),
    };
    this.dialog
      .open(AddUserDialog, { data, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((added?: boolean) => added && this.users.reload());
  }
}
