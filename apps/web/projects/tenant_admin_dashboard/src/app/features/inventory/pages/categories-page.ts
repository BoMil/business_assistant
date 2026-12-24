import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { TranslocoPipe } from '@jsverse/transloco';
import { filter, switchMap } from 'rxjs';
import { LanguageService } from 'shared/core';
import { ConfirmDialog, ConfirmDialogData, Notifier } from 'shared/ui';
import { CategoryDialog } from '../components/category-dialog';
import { InventoryApi } from '../data/inventory.api';
import { Category } from '../data/inventory.models';

/** All categories by name; create/rename in a dialog, delete leaves their products without a category. */
@Component({
  selector: 'app-categories-page',
  imports: [MatButtonModule, MatIconModule, MatTableModule, MatTooltipModule, TranslocoPipe],
  template: `
    <section class="ba-card">
      <div class="toolbar">
        <button mat-flat-button type="button" (click)="edit()">
          <mat-icon>add</mat-icon>{{ 'inventory.categories.add' | transloco }}
        </button>
      </div>

      @if (categories.error()) {
        <div class="empty-state">
          <mat-icon>cloud_off</mat-icon>
          <p>{{ 'errors.loadFailed' | transloco }}</p>
          <button mat-stroked-button type="button" (click)="categories.reload()">
            {{ 'common.retry' | transloco }}
          </button>
        </div>
      } @else if (!categories.hasValue()) {
        @for (i of [1, 2, 3]; track i) {
          <div class="ba-skeleton row-skeleton"></div>
        }
      } @else if (rows().length === 0) {
        <div class="empty-state">
          <mat-icon>category</mat-icon>
          <p>{{ 'inventory.categories.empty' | transloco }}</p>
        </div>
      } @else {
        <div class="table-wrap">
          <table
            mat-table
            [dataSource]="rows()"
            [attr.aria-label]="'inventory.tabs.categories' | transloco"
          >
            <ng-container matColumnDef="name">
              <th mat-header-cell *matHeaderCellDef>
                {{ 'inventory.categories.fields.name' | transloco }}
              </th>
              <td mat-cell *matCellDef="let c" class="name">{{ c.name }}</td>
            </ng-container>
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef>
                <span class="ba-visually-hidden">{{ 'inventory.actions' | transloco }}</span>
              </th>
              <td mat-cell *matCellDef="let c" class="actions">
                <button
                  mat-icon-button
                  type="button"
                  [matTooltip]="'common.edit' | transloco"
                  [attr.aria-label]="('common.edit' | transloco) + ': ' + c.name"
                  (click)="edit(c)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  class="danger"
                  [matTooltip]="'common.delete' | transloco"
                  [attr.aria-label]="('common.delete' | transloco) + ': ' + c.name"
                  (click)="remove(c)"
                >
                  <mat-icon>delete</mat-icon>
                </button>
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="columns"></tr>
            <tr mat-row *matRowDef="let c; columns: columns"></tr>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .toolbar {
      display: flex;
      justify-content: flex-end;
      margin-bottom: var(--ba-space-3);
    }
    table {
      background: transparent;
    }
    .name {
      font-weight: var(--ba-weight-medium);
    }
    .actions {
      text-align: end;
      white-space: nowrap;
    }
    .danger {
      color: var(--ba-error);
    }
    .row-skeleton {
      height: 44px;
      margin-bottom: var(--ba-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class CategoriesPage {
  private readonly api = inject(InventoryApi);
  private readonly dialog = inject(MatDialog);
  private readonly notifier = inject(Notifier);
  private readonly language = inject(LanguageService);

  protected readonly columns = ['name', 'actions'];
  protected readonly categories = this.api.categoriesResource();
  protected readonly rows = computed(() =>
    [...(this.categories.value() ?? [])].sort((a, b) =>
      a.name.localeCompare(b.name, this.language.active()),
    ),
  );

  protected edit(category?: Category): void {
    this.dialog
      .open(CategoryDialog, { data: category ?? null, width: '440px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((saved?: boolean) => saved && this.categories.reload());
  }

  protected remove(category: Category): void {
    const data: ConfirmDialogData = {
      title: 'inventory.categories.delete.title',
      message: 'inventory.categories.delete.message',
      confirm: 'common.delete',
      params: { name: category.name },
      destructive: true,
    };
    this.dialog
      .open(ConfirmDialog, { data, maxWidth: '480px' })
      .afterClosed()
      .pipe(
        filter(Boolean),
        switchMap(() => this.api.deleteCategory(category.id)),
      )
      .subscribe({
        next: () => {
          this.notifier.success('inventory.categories.delete.done', { name: category.name });
          this.categories.reload();
        },
        error: (error: unknown) => this.notifier.error(error),
      });
  }
}
