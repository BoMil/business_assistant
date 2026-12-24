import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { ColorField, FieldErrorPipe, hexColorValidator, Notifier } from 'shared/ui';
import { notBlank } from '../../../core/forms/validators';
import { imageError, ImagesApi } from '../../../core/images/images';
import { CurrentTenant } from '../../../core/tenant/current-tenant';
import { BrandPreview } from '../components/brand-preview';
import { currencyOptions, toSettingsValue, toUpdateRequest } from '../data/settings';
import { SettingsApi } from '../data/settings.api';

/**
 * The tenant's own settings (`PUT /tenants/me`): name, brand colors, logo and currency, with a live preview of the
 * form's brand. The logo is uploaded as soon as it is picked; saving refreshes `CurrentTenant`, so the portal's theme,
 * logo and name follow at once.
 */
@Component({
  selector: 'app-settings-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslocoPipe,
    FieldErrorPipe,
    BrandPreview,
    ColorField,
  ],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class SettingsPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(SettingsApi);
  private readonly images = inject(ImagesApi);
  private readonly notifier = inject(Notifier);
  protected readonly tenant = inject(CurrentTenant).resource;

  protected readonly form = this.fb.group({
    name: ['', [notBlank, Validators.maxLength(200)]],
    primaryColor: ['', [Validators.required, hexColorValidator]],
    accentColor: ['', [Validators.required, hexColorValidator]],
    errorColor: ['', [Validators.required, hexColorValidator]],
    logoUrl: [''],
    currency: ['', Validators.required],
  });
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly currencies = computed(() =>
    currencyOptions(this.tenant.hasValue() ? this.tenant.value().currency : ''),
  );
  protected readonly imageError = signal<'type' | 'size' | null>(null);
  protected readonly uploading = signal(false);
  protected readonly saving = signal(false);

  constructor() {
    // Load the saved values, but never overwrite unsaved edits.
    effect(() => {
      if (!this.tenant.hasValue()) return;
      const tenant = this.tenant.value();
      untracked(() => {
        if (this.form.dirty) return;
        this.form.reset(toSettingsValue(tenant));
        this.showColorErrors();
      });
    });
  }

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
        this.setLogo(url);
      },
      error: (error: unknown) => {
        this.uploading.set(false);
        this.notifier.error(error);
      },
    });
  }

  protected setLogo(url: string): void {
    this.form.controls.logoUrl.setValue(url);
    this.form.controls.logoUrl.markAsDirty();
  }

  /** Back to the saved values. */
  protected reset(): void {
    if (this.tenant.hasValue()) {
      this.form.reset(toSettingsValue(this.tenant.value()));
      this.showColorErrors();
    }
    this.imageError.set(null);
  }

  /** A saved color in an older format shows its error right away, not only after it is touched. */
  private showColorErrors(): void {
    const { primaryColor, accentColor, errorColor } = this.form.controls;
    for (const control of [primaryColor, accentColor, errorColor]) {
      if (control.invalid) control.markAsTouched();
    }
  }

  protected save(): void {
    if (this.form.invalid || this.form.pristine || this.saving() || this.uploading()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const body = toUpdateRequest(this.form.getRawValue());
    // Disabled while saving, so no edit is made that the reload would then overwrite.
    this.form.disable();
    this.api.update(body).subscribe({
      next: () => {
        this.saving.set(false);
        this.form.enable();
        this.form.markAsPristine();
        this.tenant.reload();
        this.notifier.success('settings.saved');
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.form.enable();
        this.notifier.error(error, this.form.controls);
      },
    });
  }
}
