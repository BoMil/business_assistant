import { AbstractControl, ValidationErrors, Validators } from '@angular/forms';

/** 3-letter ISO 4217 code, uppercase. Error key `currency`. */
export const currencyCode = withKey(Validators.pattern(/^[A-Z]{3}$/), 'currency');

/** Lowercase ASCII words joined by single dashes. Error key `slug`. */
export const slugFormat = withKey(Validators.pattern(/^[a-z0-9]+(-[a-z0-9]+)*$/), 'slug');

/** Blank, or an absolute http/https URL (as the backend expects for a logo). Error key `httpUrl`. */
export function httpUrl(control: AbstractControl<string>): ValidationErrors | null {
  const value = control.value.trim();
  if (!value) return null;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol) ? null : { httpUrl: true };
  } catch {
    return { httpUrl: true };
  }
}

function withKey(validator: ReturnType<typeof Validators.pattern>, key: string) {
  return (...args: Parameters<typeof validator>) => (validator(...args) ? { [key]: true } : null);
}
