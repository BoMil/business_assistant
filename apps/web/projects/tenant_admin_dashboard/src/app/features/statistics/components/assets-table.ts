import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { TranslocoPipe, translateSignal } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { AssetStatistics } from '../data/statistics.models';
import { Noun } from '../../../core/tenant/transactions';
import { ASSET_COLUMNS, sortAssets } from '../data/statistics';

/** All assets of the period, sortable on the client; unsorted keeps the server order (revenue descending). */
@Component({
  selector: 'app-assets-table',
  imports: [MatSortModule, MatTableModule, TranslocoPipe],
  template: `
    <div class="table-wrap">
      <table
        mat-table
        matSort
        [dataSource]="rows()"
        [attr.aria-label]="'statistics.assets.title' | transloco"
        (matSortChange)="sort.set($event)"
      >
        <ng-container matColumnDef="name">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>
            {{ 'statistics.assets.name' | transloco }}
          </th>
          <td mat-cell *matCellDef="let a" class="name">{{ a.name }}</td>
        </ng-container>
        <ng-container matColumnDef="category">
          <th mat-header-cell *matHeaderCellDef mat-sort-header>
            {{ 'statistics.assets.category' | transloco }}
          </th>
          <td mat-cell *matCellDef="let a" class="muted">
            {{ a.categoryName ?? ('statistics.uncategorized' | transloco) }}
          </td>
        </ng-container>
        @for (column of figureColumns; track column) {
          <ng-container [matColumnDef]="column">
            <th mat-header-cell *matHeaderCellDef mat-sort-header arrowPosition="before">
              {{
                (column === 'eventCount'
                  ? 'statistics.noun.' + noun() + '.count'
                  : 'statistics.assets.' + column
                ) | transloco
              }}
            </th>
            <td mat-cell *matCellDef="let a" class="figure ba-figure">
              {{ column === 'revenue' ? money().format(a.revenue) : count().format(a[column]) }}
            </td>
          </ng-container>
        }
        <tr mat-header-row *matHeaderRowDef="columns"></tr>
        <tr mat-row *matRowDef="let a; columns: columns"></tr>
      </table>
    </div>
  `,
  styles: `
    table {
      background: transparent;
    }
    .name {
      font-weight: var(--ba-weight-medium);
    }
    .muted {
      color: var(--ba-text-muted);
    }
    .figure,
    th.mat-column-eventCount,
    th.mat-column-quantity,
    th.mat-column-revenue {
      text-align: end;
      white-space: nowrap;
    }
    th.mat-column-eventCount,
    th.mat-column-quantity,
    th.mat-column-revenue {
      ::ng-deep .mat-sort-header-container {
        justify-content: flex-end;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AssetsTable {
  readonly assets = input.required<AssetStatistics[]>();
  readonly money = input.required<Intl.NumberFormat>();
  readonly noun = input.required<Noun>();

  private readonly language = inject(LanguageService);
  private readonly uncategorized = translateSignal('statistics.uncategorized');

  protected readonly columns = ASSET_COLUMNS;
  protected readonly figureColumns = ['eventCount', 'quantity', 'revenue'] as const;
  protected readonly sort = signal<Sort>({ active: '', direction: '' });
  protected readonly count = computed(() => new Intl.NumberFormat(this.language.active()));

  protected readonly rows = computed(() =>
    sortAssets(
      this.assets(),
      this.sort().active,
      this.sort().direction,
      this.language.active(),
      this.uncategorized(),
    ),
  );
}
