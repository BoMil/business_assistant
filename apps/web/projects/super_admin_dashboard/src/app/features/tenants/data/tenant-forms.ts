import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { TenantType } from 'shared/api';
import { DEFAULT_FEATURE_FLAGS, DEFAULT_MODULES } from '../../../core/tenants/tenant.models';

/** Modules + feature flags, shared by the create wizard and the detail settings form. */
export function featuresForm(fb: NonNullableFormBuilder, type: TenantType) {
  const modules = DEFAULT_MODULES[type];
  return fb.group({
    modules: fb.group({
      events: modules.events,
      inventory: modules.inventory,
      clients: modules.clients,
    }),
    featureFlags: fb.group({
      themeChange: DEFAULT_FEATURE_FLAGS.themeChange,
      language: DEFAULT_FEATURE_FLAGS.language,
    }),
  });
}

/** Firebase project config; every field is required by the backend. */
export function firebaseForm(fb: NonNullableFormBuilder) {
  return fb.group({
    androidApiKey: ['', Validators.required],
    androidAppId: ['', Validators.required],
    projectId: ['', Validators.required],
    messagingSenderId: ['', Validators.required],
    storageBucket: ['', Validators.required],
    serviceAccountJson: ['', Validators.required],
  });
}

export type FeaturesForm = ReturnType<typeof featuresForm>;
export type FirebaseForm = ReturnType<typeof firebaseForm>;
