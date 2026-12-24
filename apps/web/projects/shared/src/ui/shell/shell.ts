import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { LANGUAGES, LanguageService } from '../../core/i18n/language.service';
import { ThemeService } from '../theme/theme.service';

export interface NavItem {
  /** Material icon name. */
  icon: string;
  /** Translation key of the label. */
  labelKey: string;
  route: string;
}

/**
 * App layout: collapsible sidebar (a drawer below 960px), top bar and content.
 * Slots: `[shellBrand]` (sidebar header), `[shellTitle]` (top bar title), `[shellActions]` (top bar, before
 * the language/theme buttons), default (page content).
 */
@Component({
  selector: 'lib-shell',
  imports: [
    MatSidenavModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
    RouterLink,
    RouterLinkActive,
    TranslocoPipe,
  ],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  readonly navItems = input.required<NavItem[]>();

  protected readonly theme = inject(ThemeService);
  protected readonly language = inject(LanguageService);
  protected readonly languages = LANGUAGES;
  protected readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 959.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
  protected readonly collapsed = signal(false);
  protected readonly drawerOpen = signal(false);

  protected toggleNav(): void {
    if (this.narrow()) {
      this.drawerOpen.update((open) => !open);
    } else {
      this.collapsed.update((collapsed) => !collapsed);
    }
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
  }
}
