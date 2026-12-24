import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from 'shared/core';
import { LocalDatePipe } from 'shared/ui';
import { Noun } from '../../../core/tenant/transactions';
import { TransactionStatistics } from '../data/statistics.models';
import { filterByStatus, sortTransactions, STATUS_FILTERS, StatusFilter } from '../data/statistics';

const COLUMNS = [
  'index',
  'title',
  'from',
  'status',
  'assetsValue',
  'costs',
  'revenue',
  'costsTotal',
  'net',
];

/** Every transaction of the period with its costs; status filter in the URL (`status`), sort on the client. */
@Component({
  selector: 'app-transactions-table',
  imports: [
    LocalDatePipe,
    MatChipsModule,
    MatSortModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
  ],
  template: `
    @if (hasStatus()) {
      <mat-chip-listbox
        class="statuses"
        [attr.aria-label]="'statistics.table.status.label' | transloco"
      >
        @for (option of statusOptions; track option) {
          <mat-chip-option
            [selected]="option === (status() ?? 'all')"
            [selectable]="option !== (status() ?? 'all')"
            (selectionChange)="
              $event.isUserInput && statusChange.emit(option === 'all' ? null : option)
            "
          >
            {{ 'statistics.table.status.' + option | transloco }}
          </mat-chip-option>
        }
      </mat-chip-listbox>
    }

    @if (rows().length === 0) {
      <div class="empty-state">
        <p>{{ 'statistics.table.noMatches' | transloco }}</p>
      </div>
    } @else {
      <div class="table-wrap">
        <table
          mat-table
          matSort
          [dataSource]="rows()"
          [attr.aria-label]="'statistics.noun.' + noun() + '.table' | transloco"
          (matSortChange)="sort.set($event)"
        >
          <ng-container matColumnDef="index">
            <th mat-header-cell *matHeaderCellDef>{{ 'statistics.table.index' | transloco }}</th>
            <td mat-cell *matCellDef="let t; let i = index" class="muted ba-figure">{{ i + 1 }}</td>
          </ng-container>
          <ng-container matColumnDef="title">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.noun.' + noun() + '.column' | transloco) }
              "
            >
              {{ 'statistics.noun.' + noun() + '.column' | transloco }}
            </th>
            <td mat-cell *matCellDef="let t">
              <a
                class="title"
                [routerLink]="['/events', t.id]"
                (click)="$event.stopPropagation()"
                >{{ t.title }}</a
              >
              @if (t.clientName) {
                <span class="client">{{ t.clientName }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="from">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.table.date' | transloco) }
              "
            >
              {{ 'statistics.table.date' | transloco }}
            </th>
            <td mat-cell *matCellDef="let t" class="nowrap">{{ t.from | localDate }}</td>
          </ng-container>
          <ng-container matColumnDef="status">
            <th mat-header-cell *matHeaderCellDef>
              {{ 'statistics.table.status.label' | transloco }}
            </th>
            <td mat-cell *matCellDef="let t">
              @if (t.status) {
                <span
                  class="status-chip"
                  [class.primary]="t.status === 'InProgress'"
                  [class.warning]="t.status === 'Pending'"
                  [class.error]="t.status === 'Canceled'"
                >
                  {{ 'transactions.statuses.' + t.status | transloco }}
                </span>
              } @else {
                <span aria-hidden="true">—</span
                ><span class="ba-visually-hidden">{{ 'statistics.table.none' | transloco }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="assetsValue">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              arrowPosition="before"
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.table.assets' | transloco) }
              "
            >
              {{ 'statistics.table.assets' | transloco }}
            </th>
            <td mat-cell *matCellDef="let t" class="figure ba-figure">
              {{ money().format(t.assetsValue) }}
            </td>
          </ng-container>
          <ng-container matColumnDef="costs">
            <th mat-header-cell *matHeaderCellDef>{{ 'statistics.table.costs' | transloco }}</th>
            <td mat-cell *matCellDef="let t" class="costs">
              @for (cost of t.costs; track $index) {
                <span class="cost">
                  {{ cost.title }}: <span class="ba-figure">{{ money().format(cost.cost) }}</span>
                  @if (cost.isIncludedInTotalCost) {
                    ({{ 'statistics.table.included' | transloco }})
                  }
                </span>
              } @empty {
                <span aria-hidden="true">—</span
                ><span class="ba-visually-hidden">{{ 'statistics.table.none' | transloco }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="revenue">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              arrowPosition="before"
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.kpi.charged' | transloco) }
              "
            >
              {{ 'statistics.kpi.charged' | transloco }}
            </th>
            <td mat-cell *matCellDef="let t" class="figure ba-figure">
              {{ money().format(t.revenue) }}
            </td>
          </ng-container>
          <ng-container matColumnDef="costsTotal">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              arrowPosition="before"
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.table.costsTotal' | transloco) }
              "
            >
              {{ 'statistics.table.costsTotal' | transloco }}
            </th>
            <td
              mat-cell
              *matCellDef="let t"
              class="figure ba-figure"
              [class.negative]="t.costsTotal > 0"
            >
              @if (t.costsTotal > 0) {
                {{ money().format(-t.costsTotal) }}
              } @else {
                <span aria-hidden="true">—</span
                ><span class="ba-visually-hidden">{{ 'statistics.table.none' | transloco }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="net">
            <th
              mat-header-cell
              *matHeaderCellDef
              mat-sort-header
              arrowPosition="before"
              [sortActionDescription]="
                'statistics.table.sortBy'
                  | transloco: { column: ('statistics.kpi.net' | transloco) }
              "
            >
              {{ 'statistics.kpi.net' | transloco }}
            </th>
            <td
              mat-cell
              *matCellDef="let t"
              class="figure ba-figure net"
              [class.positive]="t.net > 0 && t.status !== 'Canceled'"
              [class.negative]="t.net < 0 && t.status !== 'Canceled'"
            >
              {{ money().format(t.net) }}
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr
            mat-row
            *matRowDef="let t; columns: columns"
            class="row"
            [class.canceled]="t.status === 'Canceled'"
            (click)="open(t)"
          ></tr>
        </table>
      </div>
    }
  `,
  styles: `
    .statuses {
      display: block;
      margin-bottom: var(--ba-space-3);
    }
    table {
      background: transparent;
    }
    .row {
      cursor: pointer;
    }
    .row:hover {
      background: var(--ba-surface-muted);
    }
    .title {
      display: block;
      color: inherit;
      font-weight: var(--ba-weight-medium);
      text-decoration: none;
    }
    .title:hover,
    .title:focus-visible {
      text-decoration: underline;
    }
    .client,
    .muted {
      color: var(--ba-text-muted);
    }
    .client {
      font-size: var(--ba-text-xs);
    }
    .nowrap {
      white-space: nowrap;
    }
    td.mat-column-title {
      min-width: 160px;
    }
    .costs {
      min-width: 180px;
      font-size: var(--ba-text-sm);
    }
    .cost {
      display: block;
    }
    .figure,
    th.mat-column-assetsValue,
    th.mat-column-revenue,
    th.mat-column-costsTotal,
    th.mat-column-net {
      text-align: end;
      white-space: nowrap;
    }
    th.mat-column-assetsValue,
    th.mat-column-revenue,
    th.mat-column-costsTotal,
    th.mat-column-net {
      ::ng-deep .mat-sort-header-container {
        justify-content: flex-end;
      }
    }
    .net {
      font-weight: var(--ba-weight-semibold);
    }
    .positive {
      color: var(--ba-success);
    }
    .negative {
      color: var(--ba-error);
    }
    .canceled .figure {
      text-decoration: line-through;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TransactionsTable {
  readonly items = input.required<TransactionStatistics[]>();
  readonly status = input.required<StatusFilter | null>();
  readonly money = input.required<Intl.NumberFormat>();
  readonly noun = input.required<Noun>();
  readonly statusChange = output<StatusFilter | null>();

  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);

  protected readonly columns = COLUMNS;
  protected readonly statusOptions = ['all', ...Object.keys(STATUS_FILTERS)] as (
    StatusFilter | 'all'
  )[];
  protected readonly sort = signal<Sort>({ active: '', direction: '' });

  /** The status chips only make sense when some rows have a status; without them the filter is off too. */
  protected readonly hasStatus = computed(() => this.items().some((i) => i.status !== null));

  protected readonly rows = computed(() =>
    sortTransactions(
      filterByStatus(this.items(), this.hasStatus() ? this.status() : null),
      this.sort().active,
      this.sort().direction,
      this.language.active(),
    ),
  );

  protected open(t: TransactionStatistics): void {
    void this.router.navigate(['/events', t.id]);
  }
}
