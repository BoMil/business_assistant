import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { FieldErrorPipe, Notifier } from 'shared/ui';
import { notBlank } from '../../../core/forms/validators';
import { InventoryApi } from '../data/inventory.api';
import { Category } from '../data/inventory.models';

/** Create (`data` null) or rename a category; an existing image URL is kept. Closes with `true` once saved. */
@Component({
  selector: 'app-category-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoPipe,
    FieldErrorPipe,
  ],
  template: `
    <h2 mat-dialog-title>
      {{ (category ? 'inventory.categories.edit' : 'inventory.categories.add') | transloco }}
    </h2>
    <mat-dialog-content>
      <form id="category" class="form" [formGroup]="form" (ngSubmit)="submit()">
        <mat-form-field appearance="outline">
          <mat-label>{{ 'inventory.categories.fields.name' | transloco }}</mat-label>
          <input matInput maxlength="200" formControlName="name" />
          <mat-error>{{ form.controls.name.errors | fieldError }}</mat-error>
        </mat-form-field>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" mat-dialog-close [disabled]="saving()">
        {{ 'common.cancel' | transloco }}
      </button>
      <button mat-flat-button type="submit" form="category" [disabled]="saving()">
        {{ 'common.save' | transloco }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .form {
      display: grid;
      padding-top: var(--ba-space-2);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryDialog {
  protected readonly category = inject<Category | null>(MAT_DIALOG_DATA);
  private readonly api = inject(InventoryApi);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef = inject<MatDialogRef<CategoryDialog, boolean>>(MatDialogRef);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [this.category?.name ?? '', [notBlank, Validators.maxLength(200)]],
  });
  protected readonly saving = signal(false);

  protected submit(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const body = {
      name: this.form.getRawValue().name.trim(),
      imgUrl: this.category?.imgUrl ?? null,
    };
    this.saving.set(true);
    const request: Observable<unknown> = this.category
      ? this.api.updateCategory(this.category.id, body)
      : this.api.createCategory(body);
    request.subscribe({
      next: () => {
        this.notifier.success(
          this.category ? 'inventory.categories.saved' : 'inventory.categories.added',
          { name: body.name },
        );
        this.dialogRef.close(true);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.notifier.error(error, this.form.controls);
      },
    });
  }
}
