import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule, Sort, SortDirection } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { TenantSummary } from 'shared/api';
import { LocalDatePipe, TenantAvatar } from 'shared/ui';
import { filterAndSortTenants } from '../data/tenant-list';
import { TENANT_TYPES } from '../../../core/tenants/tenant.models';
import { TenantsApi } from '../../../core/tenants/tenants.api';

const ALL_COLUMNS = [
  'avatar',
  'name',
  'slug',
  'type',
  'currency',
  'userCount',
  'isActive',
  'createdAt',
];
const NARROW_COLUMNS = ['avatar', 'name', 'isActive'];

/** Client-side search, filters and sort, all in query params (`q`, `type`, `status`, `sort`, `dir`). */
@Component({
  selector: 'app-tenants-list-page',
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
    TenantAvatar,
  ],
  templateUrl: './tenants-list-page.html',
  styleUrl: './tenants-list-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TenantsListPage {
  private readonly router = inject(Router);

  // Router input binding sets absent query params to `undefined`; filterAndSortTenants applies the defaults.
  readonly q = input<string>();
  readonly type = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly dir = input<SortDirection>();

  protected readonly types = TENANT_TYPES;
  protected readonly tenants = inject(TenantsApi).listResource();
  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );

  protected readonly rows = computed(() =>
    filterAndSortTenants(this.tenants.hasValue() ? this.tenants.value() : [], {
      q: this.q(),
      type: this.type(),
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

  protected open(tenant: TenantSummary): void {
    void this.router.navigate(['/tenants', tenant.id]);
  }
}
