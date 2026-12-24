import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { ErrorStateMatcher } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { Observable } from 'rxjs';
import { FieldErrorPipe, Notifier } from 'shared/ui';
import { notBlank } from '../../../core/forms/validators';
import { imageError, ImagesApi } from '../../../core/images/images';
import { priceRequired } from '../data/inventory';
import { InventoryApi } from '../data/inventory.api';
import { Asset } from '../../../core/business/business.models';
import { AssetRequest } from '../data/inventory.models';

/** Error key `integer` for a value that is not a whole number. */
const integer = (control: AbstractControl): ValidationErrors | null =>
  Number.isInteger(control.value) ? null : { integer: true };

/** Puts the price inputs in the error state for the group's `priceRequired` too, once touched. */
const priceErrors: ErrorStateMatcher = {
  isErrorState: (control) =>
    !!control &&
    (control.invalid || !!control.parent?.hasError('priceRequired')) &&
    control.touched,
};

/**
 * Create (`data` null) or edit a product. The image is uploaded as soon as it is picked; the returned URL is saved
 * with the product. Closes with `true` once saved.
 */
@Component({
  selector: 'app-product-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
    FieldErrorPipe,
  ],
  templateUrl: './product-dialog.html',
  styles: `
    form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: var(--ba-space-2) var(--ba-space-3);
      padding-top: var(--ba-space-2);
    }
    .wide {
      grid-column: 1 / -1;
    }
    .image {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ba-space-3);
      margin-bottom: var(--ba-space-3);
    }
    .preview {
      display: grid;
      place-items: center;
      width: 96px;
      height: 96px;
      border-radius: var(--ba-radius-md);
      background: var(--ba-surface-muted);
      color: var(--ba-text-muted);
      object-fit: cover;
    }
    .image-hint {
      margin: 0;
      color: var(--ba-text-muted);
      font-size: var(--ba-text-sm);
    }
    .image-error,
    .price-error {
      margin: 0;
      color: var(--ba-error);
      font-size: var(--ba-text-sm);
    }
    .price-error {
      margin-bottom: var(--ba-space-3);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductDialog {
  protected readonly asset = inject<Asset | null>(MAT_DIALOG_DATA);
  private readonly api = inject(InventoryApi);
  private readonly images = inject(ImagesApi);
  private readonly notifier = inject(Notifier);
  private readonly dialogRef = inject<MatDialogRef<ProductDialog, boolean>>(MatDialogRef);

  protected readonly categories = this.api.categoriesResource();
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly priceErrors = priceErrors;
  protected readonly form = this.fb.group(
    {
      name: [this.asset?.name ?? '', [notBlank, Validators.maxLength(200)]],
      categoryId: this.fb.control<string | null>(this.asset?.categoryId ?? null),
      rentalPrice: this.fb.control<number | null>(
        this.asset?.rentalPrice ?? null,
        Validators.min(0),
      ),
      salePrice: this.fb.control<number | null>(this.asset?.salePrice ?? null, Validators.min(0)),
      stockCount: [this.asset?.stockCount ?? 0, [Validators.required, Validators.min(0), integer]],
      description: [this.asset?.description ?? '', Validators.maxLength(1000)],
    },
    { validators: priceRequired },
  );
  protected readonly imgUrl = signal(this.asset?.imgUrl ?? null);
  protected readonly imageError = signal<'type' | 'size' | null>(null);
  protected readonly uploading = signal(false);
  protected readonly saving = signal(false);

  protected pickImage(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.imageError.set(imageError(file));
    if (this.imageError()) return;
    this.uploading.set(true);
    this.images.upload(file).subscribe({
      next: (url) => {
        this.uploading.set(false);
        this.imgUrl.set(url);
      },
      error: (error: unknown) => {
        this.uploading.set(false);
        this.notifier.error(error);
      },
    });
  }

  protected submit(): void {
    if (this.form.invalid || this.saving() || this.uploading()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const body: AssetRequest = {
      ...value,
      name: value.name.trim(),
      description: value.description.trim() || null,
      imgUrl: this.imgUrl(),
    };
    this.saving.set(true);
    const request: Observable<unknown> = this.asset
      ? this.api.updateAsset(this.asset.id, body)
      : this.api.createAsset(body);
    request.subscribe({
      next: () => {
        this.notifier.success(
          this.asset ? 'inventory.products.saved' : 'inventory.products.added',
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
