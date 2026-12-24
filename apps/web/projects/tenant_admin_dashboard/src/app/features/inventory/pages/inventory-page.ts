import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** Inventory with its two tabs as child routes: products (`/inventory`) and categories (`/inventory/categories`). */
@Component({
  selector: 'app-inventory-page',
  imports: [MatTabsModule, RouterLink, RouterLinkActive, RouterOutlet, TranslocoPipe],
  template: `
    <header class="page-header">
      <div>
        <h2 class="page-title">{{ 'inventory.title' | transloco }}</h2>
        <p class="page-subtitle">{{ 'inventory.subtitle' | transloco }}</p>
      </div>
    </header>

    <nav mat-tab-nav-bar [tabPanel]="panel" [attr.aria-label]="'inventory.tabs.label' | transloco">
      <a
        mat-tab-link
        routerLink="."
        routerLinkActive
        #products="routerLinkActive"
        [routerLinkActiveOptions]="{ exact: true }"
        [active]="products.isActive"
      >
        {{ 'inventory.tabs.products' | transloco }}
      </a>
      <a
        mat-tab-link
        routerLink="categories"
        routerLinkActive
        #categories="routerLinkActive"
        [active]="categories.isActive"
      >
        {{ 'inventory.tabs.categories' | transloco }}
      </a>
    </nav>

    <mat-tab-nav-panel #panel class="panel">
      <router-outlet />
    </mat-tab-nav-panel>
  `,
  styles: `
    .panel {
      display: block;
      padding-top: var(--ba-space-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class InventoryPage {}
