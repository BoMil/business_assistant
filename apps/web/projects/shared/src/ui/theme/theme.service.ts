import { DOCUMENT, inject, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';

/** Tenant brand colors as `#rrggbb` hex. */
export interface Brand {
  primary: string;
  accent: string;
}

const STORAGE_KEY = 'ba.theme';

/**
 * Light/dark mode (the `dark` class on `<html>`) and the runtime brand override.
 * The brand sets the `--ba-primary`/`--ba-accent` tokens, which Material's `--mat-sys-primary` follows (see `styles/theme.scss`).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly modeState = signal<ThemeMode>('light');
  private readonly brandState = signal<Brand | null>(null);

  readonly mode = this.modeState.asReadonly();
  readonly brand = this.brandState.asReadonly();

  constructor() {
    const stored = localStorage.getItem(STORAGE_KEY);
    const systemDark = matchMedia('(prefers-color-scheme: dark)').matches;
    this.apply(stored === 'light' || stored === 'dark' ? stored : systemDark ? 'dark' : 'light');
  }

  toggle(): void {
    const next = this.modeState() === 'dark' ? 'light' : 'dark';
    localStorage.setItem(STORAGE_KEY, next);
    this.apply(next);
  }

  /**
   * A color that is not `#rrggbb` (or `rrggbb`) keeps the default token: CSS would drop it and ECharts would draw its
   * series black or grey.
   */
  setBrand(brand: Brand): void {
    const style = this.root.style;
    for (const [token, value] of [
      ['primary', brand.primary],
      ['accent', brand.accent],
    ]) {
      const hex = hexColor(value);
      if (hex) {
        style.setProperty(`--ba-${token}`, hex);
        style.setProperty(`--ba-on-${token}`, onColor(hex));
      } else {
        style.removeProperty(`--ba-${token}`);
        style.removeProperty(`--ba-on-${token}`);
      }
    }
    this.brandState.set(brand);
  }

  /** Back to the default tokens (e.g. on sign-out). */
  clearBrand(): void {
    for (const token of ['primary', 'on-primary', 'accent', 'on-accent']) {
      this.root.style.removeProperty(`--ba-${token}`);
    }
    this.brandState.set(null);
  }

  private apply(mode: ThemeMode): void {
    this.root.classList.toggle('dark', mode === 'dark');
    this.modeState.set(mode);
  }
}

/** `#rrggbb` from `#rrggbb` or `rrggbb`; null for anything else. */
export function hexColor(value: string): string | null {
  return /^#?[0-9a-f]{6}$/i.test(value) ? `#${value.replace('#', '')}` : null;
}

/** Readable text color on top of a `#rrggbb` background (WCAG relative luminance). */
export function onColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#111827' : '#ffffff';
}
