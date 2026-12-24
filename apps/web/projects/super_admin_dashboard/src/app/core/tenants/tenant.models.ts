/** Super-admin-only DTOs of the Identity `/tenants` endpoints; the ones both apps use are in `shared/api`. */
import { FeatureFlags, TenantModules, TenantType } from 'shared/api';

/** `PUT /tenants/{id}` body. Slug and type cannot be changed. */
export interface UpdateTenantRequest {
  name: string;
  primaryColor: string;
  accentColor: string;
  errorColor: string;
  logoUrl: string | null;
  currency: string;
  modules: TenantModules;
  featureFlags: FeatureFlags;
}

/** `POST /tenants/register` body. Modules are seeded from `type`, feature flags default to on. */
export interface RegisterTenantRequest {
  tenantName: string;
  slug: string;
  primaryColor: string;
  accentColor: string;
  errorColor: string;
  type: TenantType;
  ownerFirstName: string;
  ownerLastName: string;
  ownerEmail: string;
  ownerPhoneNumber: string;
  ownerPassword: string;
  currency: string;
}

export interface RegisterTenantResult {
  tenantId: string;
  ownerId: string;
}

/** `PUT /tenants/{slug}/firebase-config` body. */
export interface FirebaseConfigRequest {
  androidApiKey: string;
  androidAppId: string;
  projectId: string;
  messagingSenderId: string;
  storageBucket: string;
  serviceAccountJson: string;
}

export const TENANT_TYPES: TenantType[] = ['Rental', 'Farming'];

/** What the backend seeds on register, per type. */
export const DEFAULT_MODULES: Record<TenantType, TenantModules> = {
  Rental: { events: true, inventory: true, clients: true },
  Farming: { events: false, inventory: true, clients: false },
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = { themeChange: true, language: true };
