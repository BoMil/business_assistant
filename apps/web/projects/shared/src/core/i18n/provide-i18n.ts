import { HttpClient } from '@angular/common/http';
import { inject, Injectable, isDevMode, provideAppInitializer } from '@angular/core';
import { provideTransloco, Translation, TranslocoLoader } from '@jsverse/transloco';
import { forkJoin, map } from 'rxjs';
import { LANGUAGES, LanguageService } from './language.service';

/** Merges the shared keys (`i18n/shared/{lang}.json`, shell) with the app's own (`i18n/{lang}.json`). */
@Injectable({ providedIn: 'root' })
class I18nLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);

  getTranslation(lang: string) {
    return forkJoin([
      this.http.get<Translation>(`i18n/shared/${lang}.json`),
      this.http.get<Translation>(`i18n/${lang}.json`),
    ]).pipe(map(([shared, app]) => ({ ...shared, ...app })));
  }
}

/** Transloco with `sr` (default) and `en`, restoring the stored language on startup. Needs `provideHttpClient()`. */
export function provideI18n() {
  return [
    provideTransloco({
      config: {
        availableLangs: [...LANGUAGES],
        defaultLang: 'sr',
        reRenderOnLangChange: true,
        prodMode: !isDevMode(),
      },
      loader: I18nLoader,
    }),
    provideAppInitializer(() => inject(LanguageService).init()),
  ];
}
