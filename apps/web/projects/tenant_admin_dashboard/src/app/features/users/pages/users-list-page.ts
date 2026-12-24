import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort, SortDirection } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { TenantUser } from 'shared/api';
import { AddUserDialog, AddUserDialogData, LocalDatePipe, UserAvatar } from 'shared/ui';
import { AuthService } from '../../../core/auth/auth.service';
import { filterAndSortUsers } from '../data/user-list';
import { assignableRoles, ROLES } from '../data/user-permissions';
import { UsersApi } from '../data/users.api';

const ALL_COLUMNS = ['name', 'email', 'phoneNumber', 'role', 'isActive', 'createdAt'];
const NARROW_COLUMNS = ['name', 'role', 'isActive'];

/** Client-side search, filters and sort, all in query params (`q`, `role`, `status`, `sort`, `dir`). */
@Component({
  selector: 'app-users-list-page',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSortModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
    LocalDatePipe,
    UserAvatar,
  ],
  templateUrl: './users-list-page.html',
  styleUrl: './users-list-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class UsersListPage {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly api = inject(UsersApi);
  protected readonly auth = inject(AuthService);

  // Router input binding sets absent query params to `undefined`; filterAndSortUsers applies the defaults.
  readonly q = input<string>();
  readonly role = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly dir = input<SortDirection>();

  protected readonly roles = ROLES;
  protected readonly users = this.api.listResource();
  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );

  protected readonly rows = computed(() =>
    filterAndSortUsers(this.users.hasValue() ? this.users.value() : [], {
      q: this.q(),
      role: this.role(),
      status: this.status(),
      sort: this.sort(),
      dir: this.dir(),
    }),
  );

  protected setParams(params: Record<string, string | null | undefined>): void {
    void this.router.navigate([], {
      queryParams: Object.fromEntries(
        Object.entries(params).map(([key, value]) => [key, value || null]),
      ),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected sortChange({ active, direction }: Sort): void {
    this.setParams({ sort: direction ? active : null, dir: direction || null });
  }

  protected open(user: TenantUser): void {
    void this.router.navigate(['/users', user.id]);
  }

  protected add(): void {
    const caller = this.auth.user();
    if (!caller) return;
    const data: AddUserDialogData = {
      roles: assignableRoles(caller.role),
      add: (body) => this.api.add(body),
    };
    this.dialog
      .open(AddUserDialog, { data, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((added?: boolean) => added && this.users.reload());
  }
}
