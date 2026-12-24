import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { LanguageService } from './language.service';

describe('LanguageService', () => {
  let service: LanguageService;
  let transloco: TranslocoService;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { sr: {}, en: {} },
          translocoConfig: { availableLangs: ['sr', 'en'], defaultLang: 'sr' },
        }),
      ],
    });
    service = TestBed.inject(LanguageService);
    transloco = TestBed.inject(TranslocoService);
  });

  it('init applies the stored language', () => {
    localStorage.setItem('ba.lang', 'en');

    service.init();

    expect(transloco.getActiveLang()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('init falls back to sr when the stored value is not a supported language', () => {
    localStorage.setItem('ba.lang', 'de');

    service.init();

    expect(transloco.getActiveLang()).toBe('sr');
    expect(document.documentElement.lang).toBe('sr');
  });

  it('use persists the choice and sets the document language', () => {
    service.use('en');

    expect(localStorage.getItem('ba.lang')).toBe('en');
    expect(transloco.getActiveLang()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
