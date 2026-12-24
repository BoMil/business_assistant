import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { API_BASE_URL } from 'shared/core';
import Layout from './layout';

/** Unsigned JWT with the given claims, base64url-encoded like a real one. */
function fakeJwt(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

describe('Layout', () => {
  beforeEach(async () => {
    // The tenant is loaded only for a signed-in tenant user.
    localStorage.setItem(
      'ba.tenantAdmin.accessToken',
      fakeJwt({ sub: 'u1', role: 'Owner', tenantId: 't1' }),
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }));
    document.documentElement.removeAttribute('style');
    await TestBed.configureTestingModule({
      imports: [
        Layout,
        TranslocoTestingModule.forRoot({
          langs: { sr: { nav: { statistics: 'Статистика', users: 'Корисници' } } },
          translocoConfig: { availableLangs: ['sr'], defaultLang: 'sr' },
          preloadLangs: true,
        }),
      ],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('shows the enabled modules and the tenant name, and applies the brand colors', async () => {
    const fixture = TestBed.createComponent(Layout);
    // whenStable waits for the resources' requests, so render first and check before they are answered.
    TestBed.tick();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="/statistics"]')?.textContent).toContain('Статистика');
    expect(el.querySelector('a[href="/users"]')?.textContent).toContain('Корисници');
    expect(el.querySelector('a[href="/events"]')).toBeNull();

    const backend = TestBed.inject(HttpTestingController);
    backend.expectOne('http://api/identity/users/me').flush({
      id: 'u1',
      firstName: 'Ана',
      lastName: 'Јовић',
      email: 'ana@firma.rs',
      role: 'Owner',
    });
    backend.expectOne('http://api/identity/tenants/me').flush({
      name: 'Шатори Плус',
      primaryColor: '#1a237e',
      accentColor: '#ff6f00',
      logoUrl: null,
      modules: { events: true, inventory: false, clients: true },
    });
    await fixture.whenStable();

    expect(el.querySelector('a[href="/events"]')).not.toBeNull();
    expect(el.querySelector('a[href="/inventory"]')).toBeNull();
    expect(el.querySelector('a[href="/clients"]')).not.toBeNull();
    expect(el.querySelector('.brand-name')?.textContent).toContain('Шатори Плус');
    const style = document.documentElement.style;
    expect(style.getPropertyValue('--ba-primary')).toBe('#1a237e');
    expect(style.getPropertyValue('--ba-accent')).toBe('#ff6f00');
  });
});
