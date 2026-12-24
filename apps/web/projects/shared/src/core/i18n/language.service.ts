import { DOCUMENT, inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';

export const LANGUAGES = ['sr', 'en'] as const;
export type Language = (typeof LANGUAGES)[number];

const STORAGE_KEY = 'ba.lang';

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly transloco = inject(TranslocoService);
  private readonly document = inject(DOCUMENT);

  readonly active = this.transloco.activeLang;

  /** Applies the stored language, or the default (`sr`) when none was chosen yet. */
  init(): void {
    const stored = localStorage.getItem(STORAGE_KEY) as Language | null;
    this.apply(stored && LANGUAGES.includes(stored) ? stored : 'sr');
  }

  use(lang: Language): void {
    localStorage.setItem(STORAGE_KEY, lang);
    this.apply(lang);
  }

  private apply(lang: Language): void {
    this.transloco.setActiveLang(lang);
    this.document.documentElement.lang = lang;
  }
}
