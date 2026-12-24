import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatStepper, MatStepperModule } from '@angular/material/stepper';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { TenantType } from 'shared/api';
import { ColorField, FieldErrorPipe, hexColorValidator, Notifier } from 'shared/ui';
import { currencyCode, slugFormat } from '../../../shared/validators';
import { BrandPreview } from '../components/brand-preview';
import { FeaturesFields } from '../components/features-fields';
import { FirebaseFields } from '../components/firebase-fields';
import { CreateTenantFlow, TenantDraft } from '../data/create-tenant';
import { featuresForm, firebaseForm } from '../data/tenant-forms';
import {
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_MODULES,
  TENANT_TYPES,
} from '../../../core/tenants/tenant.models';
import { slugify } from '../data/slug';

@Component({
  selector: 'app-tenant-create-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatStepperModule,
    RouterLink,
    TranslocoPipe,
    FieldErrorPipe,
    BrandPreview,
    ColorField,
    FeaturesFields,
    FirebaseFields,
  ],
  templateUrl: './tenant-create-page.html',
  styleUrl: './tenant-create-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class TenantCreatePage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly flow = inject(CreateTenantFlow);
  private readonly notifier = inject(Notifier);
  private readonly stepper = viewChild.required(MatStepper);

  protected readonly types = TENANT_TYPES;
  protected readonly vertical = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly basics = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(200)]],
    slug: ['', [Validators.required, Validators.maxLength(100), slugFormat]],
    type: this.fb.control<TenantType>('Rental'),
    currency: ['EUR', [Validators.required, currencyCode]],
  });
  protected readonly branding = this.fb.group({
    primaryColor: ['#2563EB', [Validators.required, hexColorValidator]],
    accentColor: ['#0EA5E9', [Validators.required, hexColorValidator]],
    errorColor: ['#F04438', [Validators.required, hexColorValidator]],
  });
  protected readonly features = featuresForm(this.fb, 'Rental');
  protected readonly owner = this.fb.group({
    firstName: ['', [Validators.required, Validators.maxLength(100)]],
    lastName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
    phoneNumber: ['', [Validators.required, Validators.maxLength(20)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
  });
  protected readonly firebaseEnabled = this.fb.control(false);
  protected readonly firebase = firebaseForm(this.fb);

  protected readonly name = toSignal(this.basics.controls.name.valueChanges, { initialValue: '' });
  protected readonly brand = toSignal(
    this.branding.valueChanges.pipe(map(() => this.branding.getRawValue())),
    { initialValue: this.branding.getRawValue() },
  );
  protected readonly showPassword = signal(false);
  protected readonly submitting = signal(false);

  /** Register's body fields → the controls that show their validation errors. */
  private readonly registerControls = {
    tenantName: this.basics.controls.name,
    ...this.basics.controls,
    ...this.branding.controls,
    ownerFirstName: this.owner.controls.firstName,
    ownerLastName: this.owner.controls.lastName,
    ownerEmail: this.owner.controls.email,
    ownerPhoneNumber: this.owner.controls.phoneNumber,
    ownerPassword: this.owner.controls.password,
  };

  constructor() {
    const { name, slug, type } = this.basics.controls;
    name.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      if (!slug.dirty) slug.setValue(slugify(value));
    });
    type.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) =>
      this.features.setValue({
        modules: DEFAULT_MODULES[value],
        featureFlags: DEFAULT_FEATURE_FLAGS,
      }),
    );
    this.firebase.disable();
    this.firebaseEnabled.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((on) => (on ? this.firebase.enable() : this.firebase.disable()));
  }

  protected draft(): TenantDraft {
    const basics = this.basics.getRawValue();
    const owner = this.owner.getRawValue();
    const { modules, featureFlags } = this.features.getRawValue();
    return {
      register: {
        tenantName: basics.name.trim(),
        slug: basics.slug,
        type: basics.type,
        currency: basics.currency,
        ...this.branding.getRawValue(),
        ownerFirstName: owner.firstName.trim(),
        ownerLastName: owner.lastName.trim(),
        ownerEmail: owner.email.trim(),
        ownerPhoneNumber: owner.phoneNumber.trim(),
        ownerPassword: owner.password,
      },
      modules,
      featureFlags,
      firebase: this.firebaseEnabled.value ? this.firebase.getRawValue() : null,
    };
  }

  /** Translation keys of the modules and feature flags that are on. */
  protected enabledFeatures({ modules, featureFlags }: TenantDraft): string[] {
    return [
      ...Object.entries(modules).map(([key, on]) => on && `tenants.features.module.${key}`),
      ...Object.entries(featureFlags).map(([key, on]) => on && `tenants.features.flag.${key}`),
    ].filter((key): key is string => !!key);
  }

  protected async submit(): Promise<void> {
    if (this.submitting()) return;
    this.submitting.set(true);
    const draft = this.draft();
    try {
      await this.flow.submit(draft);
      this.notifier.success('tenants.create.created', { name: draft.register.tenantName });
    } catch (error) {
      this.notifier.error(error, this.registerControls);
      // Show the first step holding a field the server rejected (groups in step order).
      const invalid = [
        this.basics,
        this.branding,
        this.features,
        this.owner,
        this.firebase,
      ].findIndex((group) => group.invalid);
      if (invalid >= 0) this.stepper().selectedIndex = invalid;
    } finally {
      this.submitting.set(false);
    }
  }
}
