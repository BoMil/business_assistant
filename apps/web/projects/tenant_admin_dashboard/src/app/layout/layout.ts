import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { TenantModules } from 'shared/api';
import { API_BASE_URL } from 'shared/core';
import { NavItem, Shell, TenantAvatar, ThemeService } from 'shared/ui';
import { CurrentUser } from '../core/auth/auth.models';
import { AuthService } from '../core/auth/auth.service';
import { CurrentTenant } from '../core/tenant/current-tenant';

/** Nav entries of the optional modules, shown only when the tenant has the module enabled. */
const MODULE_NAV: Record<keyof TenantModules, NavItem> = {
  events: { icon: 'event', labelKey: 'nav.events', route: '/events' },
  inventory: { icon: 'inventory_2', labelKey: 'nav.inventory', route: '/inventory' },
  clients: { icon: 'contacts', labelKey: 'nav.clients', route: '/clients' },
};

/**
 * Signed-in layout: loads the caller's tenant (`GET /tenants/me`) and user (`GET /users/me`), applies the tenant's brand
 * colors, and shows its name/logo, the module navigation and the account menu with logout.
 */
@Component({
  selector: 'app-layout',
  imports: [
    RouterOutlet,
    Shell,
    TenantAvatar,
    TranslocoPipe,
    MatButtonModule,
    MatDividerModule,
    MatIconModule,
    MatMenuModule,
    MatTooltipModule,
  ],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Layout {
  protected readonly auth = inject(AuthService);
  private readonly theme = inject(ThemeService);
  private readonly url = `${inject(API_BASE_URL)}/identity`;

  protected readonly tenant = inject(CurrentTenant).resource;
  protected readonly me = httpResource<CurrentUser>(() => `${this.url}/users/me`);

  protected readonly navItems = computed<NavItem[]>(() => {
    const modules = this.tenant.hasValue() ? this.tenant.value().modules : null;
    return [
      { icon: 'insights', labelKey: 'nav.statistics', route: '/statistics' },
      ...(Object.keys(MODULE_NAV) as (keyof TenantModules)[])
        .filter((module) => modules?.[module])
        .map((module) => MODULE_NAV[module]),
      { icon: 'group', labelKey: 'nav.users', route: '/users' },
      { icon: 'settings', labelKey: 'nav.settings', route: '/settings' },
    ];
  });

  constructor() {
    effect(() => {
      if (this.tenant.hasValue()) {
        const { primaryColor, accentColor } = this.tenant.value();
        this.theme.setBrand({ primary: primaryColor, accent: accentColor });
      }
    });
  }
}
