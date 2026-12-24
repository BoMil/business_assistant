import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { TenantDetail } from 'shared/api';
import { ColorField, FieldErrorPipe, hexColorValidator, Notifier } from 'shared/ui';
import { currencyCode, httpUrl } from '../../../shared/validators';
import { featuresForm } from '../data/tenant-forms';
import { TenantsApi } from '../../../core/tenants/tenants.api';
import { BrandPreview } from './brand-preview';
import { FeaturesFields } from './features-fields';

/** Edits name, branding, logo, currency, modules and flags (`PUT /tenants/{id}`). Slug and type are fixed. */
@Component({
  selector: 'app-tenant-settings',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    TranslocoPipe,
    FieldErrorPipe,
    BrandPreview,
    ColorField,
    FeaturesFields,
  ],
  templateUrl: './tenant-settings.html',
  styleUrl: './tenant-settings.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantSettings {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TenantsApi);
  private readonly notifier = inject(Notifier);

  readonly tenant = input.required<TenantDetail>();
  /** Modules/flags the create wizard could not save; applied once over the server values, leaving the form dirty. */
  readonly pendingFeatures = input<Pick<TenantDetail, 'modules' | 'featureFlags'> | null>(null);
  readonly saved = output();

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    primaryColor: ['', [Validators.required, hexColorValidator]],
    accentColor: ['', [Validators.required, hexColorValidator]],
    errorColor: ['', [Validators.required, hexColorValidator]],
    logoUrl: ['', [Validators.maxLength(500), httpUrl]],
    currency: ['', [Validators.required, currencyCode]],
    features: featuresForm(this.fb, 'Rental'),
  });
  protected readonly value = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );
  protected readonly saving = signal(false);
  private pendingApplied = false;

  constructor() {
    // Load the server values, but never overwrite unsaved edits.
    effect(() => {
      const t = this.tenant();
      untracked(() => {
        if (this.form.dirty) return;
        this.form.reset({
          name: t.name,
          primaryColor: t.primaryColor,
          accentColor: t.accentColor,
          errorColor: t.errorColor,
          logoUrl: t.logoUrl ?? '',
          currency: t.currency,
          features: { modules: t.modules, featureFlags: t.featureFlags },
        });
        const pending = this.pendingFeatures();
        if (pending && !this.pendingApplied) {
          this.pendingApplied = true;
          this.form.controls.features.setValue({
            modules: pending.modules,
            featureFlags: pending.featureFlags,
          });
          this.form.markAsDirty();
        }
      });
    });
  }

  protected save(): void {
    if (this.form.invalid || !this.form.dirty || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const { features, logoUrl, name, ...rest } = this.form.getRawValue();
    this.saving.set(true);
    this.api
      .update(this.tenant().id, {
        ...rest,
        ...features,
        name: name.trim(),
        logoUrl: logoUrl.trim() || null,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.form.markAsPristine();
          this.notifier.success('tenants.settings.saved');
          this.saved.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.notifier.error(error, this.form.controls);
        },
      });
  }
}
