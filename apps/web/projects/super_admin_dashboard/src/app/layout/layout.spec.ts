import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { API_BASE_URL } from 'shared/core';
import Layout from './layout';

describe('Layout', () => {
  beforeEach(async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));
    await TestBed.configureTestingModule({
      imports: [
        Layout,
        TranslocoTestingModule.forRoot({
          langs: { sr: { nav: { dashboard: 'Контролна табла', tenants: 'Тенанти' } } },
          translocoConfig: { availableLangs: ['sr'], defaultLang: 'sr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('renders the shell with the dashboard and tenants nav items', async () => {
    const fixture = TestBed.createComponent(Layout);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="/dashboard"]')?.textContent).toContain('Контролна табла');
    expect(el.querySelector('a[href="/tenants"]')?.textContent).toContain('Тенанти');
  });
});
