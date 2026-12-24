import { inject, Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FeatureFlags, TenantModules } from 'shared/api';
import {
  DEFAULT_FEATURE_FLAGS,
  DEFAULT_MODULES,
  FirebaseConfigRequest,
  RegisterTenantRequest,
} from '../../../core/tenants/tenant.models';
import { TenantsApi } from '../../../core/tenants/tenants.api';

export interface TenantDraft {
  register: RegisterTenantRequest;
  modules: TenantModules;
  featureFlags: FeatureFlags;
  /** `null` when the Firebase step was skipped. */
  firebase: FirebaseConfigRequest | null;
}

/** Part of a new tenant that could not be saved after register succeeded; finished on the detail page. */
export type UnfinishedPart = 'settings' | 'firebase';

/**
 * Navigation state the detail page reads to show what is left to finish. `modules`/`featureFlags` are the wizard's
 * choices, used to pre-fill the settings form when their PUT failed.
 */
export interface CreatedTenantState {
  unfinished: UnfinishedPart[];
  modules: TenantModules;
  featureFlags: FeatureFlags;
}

/**
 * Creates a tenant: register, then `PUT /tenants/{id}` only if modules/flags differ from the type defaults,
 * then the Firebase config if given. A register failure is rethrown (nothing was created). A follow-up failure
 * is not: the tenant exists, so it never re-registers — it opens the detail page with the unfinished parts.
 */
@Injectable({ providedIn: 'root' })
export class CreateTenantFlow {
  private readonly api = inject(TenantsApi);
  private readonly router = inject(Router);

  async submit(draft: TenantDraft): Promise<void> {
    const { register } = draft;
    const { tenantId } = await firstValueFrom(this.api.register(register));
    const unfinished: UnfinishedPart[] = [];

    if (
      !sameFlags(draft.modules, DEFAULT_MODULES[register.type]) ||
      !sameFlags(draft.featureFlags, DEFAULT_FEATURE_FLAGS)
    ) {
      try {
        await firstValueFrom(
          this.api.update(tenantId, {
            name: register.tenantName,
            primaryColor: register.primaryColor,
            accentColor: register.accentColor,
            errorColor: register.errorColor,
            logoUrl: null,
            currency: register.currency,
            modules: draft.modules,
            featureFlags: draft.featureFlags,
          }),
        );
      } catch {
        unfinished.push('settings');
      }
    }

    if (draft.firebase) {
      try {
        await firstValueFrom(this.api.setFirebaseConfig(register.slug, draft.firebase));
      } catch {
        unfinished.push('firebase');
      }
    }

    // replaceUrl: Back from the detail page must not return to the (already submitted) wizard.
    await this.router.navigate(['/tenants', tenantId], {
      replaceUrl: true,
      state: {
        unfinished,
        modules: draft.modules,
        featureFlags: draft.featureFlags,
      } satisfies CreatedTenantState,
    });
  }
}

function sameFlags<T extends object>(a: T, b: T): boolean {
  return (Object.keys(b) as (keyof T)[]).every((key) => a[key] === b[key]);
}
