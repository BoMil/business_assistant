/** DTOs of Identity endpoints used by both apps (camelCase JSON, string enums). */

export type TenantType = 'Rental' | 'Farming';
export type UserRole = 'Owner' | 'Admin' | 'Member';

export interface TenantModules {
  events: boolean;
  inventory: boolean;
  clients: boolean;
}

export interface FeatureFlags {
  themeChange: boolean;
  language: boolean;
}

/** `GET /tenants` item. `userCount` counts active users only. */
export interface TenantSummary {
  id: string;
  name: string;
  slug: string;
  type: TenantType;
  currency: string;
  isActive: boolean;
  createdAt: string;
  primaryColor: string;
  logoUrl: string | null;
  userCount: number;
}

/** `GET /tenants/{id}` and `GET /tenants/me`. */
export interface TenantDetail extends TenantSummary {
  accentColor: string;
  errorColor: string;
  modules: TenantModules;
  featureFlags: FeatureFlags;
  hasFirebaseConfig: boolean;
}

/** `GET /tenants/{id}/users`, `GET /users` item and `GET /users/{id}`. */
export interface TenantUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  imgUrl: string | null;
}

/** `POST /tenants/{id}/users` and `POST /users` body. */
export interface AddTenantUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: UserRole;
}
