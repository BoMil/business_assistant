import { TenantDetail } from 'shared/api';

/** `PUT /identity/tenants/me` body. `logoUrl` null clears the logo. */
export interface UpdateMyTenantRequest {
  name: string;
  primaryColor: string;
  accentColor: string;
  errorColor: string;
  logoUrl: string | null;
  currency: string;
}

/** The settings form's value; `logoUrl` is '' when there is no logo. */
export type SettingsValue = Omit<UpdateMyTenantRequest, 'logoUrl'> & { logoUrl: string };

/** Currencies offered in the select. */
export const CURRENCIES = ['EUR', 'RSD', 'USD', 'BAM', 'MKD', 'HUF', 'CHF', 'GBP'];

/** The offered currencies, plus the saved one when it is not among them. */
export function currencyOptions(saved: string): string[] {
  return !saved || CURRENCIES.includes(saved) ? CURRENCIES : [...CURRENCIES, saved];
}

export function toSettingsValue(tenant: TenantDetail): SettingsValue {
  return {
    name: tenant.name,
    primaryColor: tenant.primaryColor,
    accentColor: tenant.accentColor,
    errorColor: tenant.errorColor,
    logoUrl: tenant.logoUrl ?? '',
    currency: tenant.currency,
  };
}

export function toUpdateRequest(value: SettingsValue): UpdateMyTenantRequest {
  return { ...value, name: value.name.trim(), logoUrl: value.logoUrl.trim() || null };
}
