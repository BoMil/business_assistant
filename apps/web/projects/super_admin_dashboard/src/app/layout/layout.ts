import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { NavItem, Shell } from 'shared/ui';
import { AuthService } from '../core/auth/auth.service';

/** Signed-in layout: shell with navigation and logout around the feature pages. */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, Shell, TranslocoPipe, MatButtonModule, MatIconModule, MatTooltipModule],
  templateUrl: './layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class Layout {
  protected readonly auth = inject(AuthService);
  protected readonly navItems: NavItem[] = [
    { icon: 'dashboard', labelKey: 'nav.dashboard', route: '/dashboard' },
    { icon: 'domain', labelKey: 'nav.tenants', route: '/tenants' },
  ];
}
