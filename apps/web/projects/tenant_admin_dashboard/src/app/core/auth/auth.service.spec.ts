import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { ThemeService } from 'shared/ui';
import { AuthService } from './auth.service';

const REFRESH = 'http://api/identity/auth/refresh-token';
const ACCESS_KEY = 'ba.tenantAdmin.accessToken';
const REFRESH_KEY = 'ba.tenantAdmin.refreshToken';

describe('AuthService', () => {
  let auth: AuthService;
  let backend: HttpTestingController;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    localStorage.clear();
    localStorage.setItem(ACCESS_KEY, 'old-access');
    localStorage.setItem(REFRESH_KEY, 'old-refresh');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    auth = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    vi.unstubAllGlobals();
  });

  it('finishes a refresh and stores the new pair even when every caller unsubscribed', () => {
    auth.refresh().subscribe().unsubscribe();

    backend.expectOne(REFRESH).flush({ accessToken: 'new-access', refreshToken: 'new-refresh' });

    expect(localStorage.getItem(ACCESS_KEY)).toBe('new-access');
    expect(localStorage.getItem(REFRESH_KEY)).toBe('new-refresh');
    expect(auth.token()).toBe('new-access');
  });

  it('adopts the pair another tab stored when it won the refresh race', () => {
    let token: string | undefined;
    auth.refresh().subscribe((t) => (token = t));
    const req = backend.expectOne(REFRESH);
    // The other tab rotated first, so the server rejects our (now revoked) refresh token.
    localStorage.setItem(ACCESS_KEY, 'tab-access');
    localStorage.setItem(REFRESH_KEY, 'tab-refresh');

    req.flush(
      { title: 'Refresh token is invalid or expired.' },
      { status: 400, statusText: 'Bad' },
    );

    expect(token).toBe('tab-access');
    expect(auth.token()).toBe('tab-access');
  });

  it('fails the refresh when it is rejected and no other tab refreshed', () => {
    let failed = false;
    auth.refresh().subscribe({ error: () => (failed = true) });

    backend.expectOne(REFRESH).flush(null, { status: 400, statusText: 'Bad' });

    expect(failed).toBe(true);
  });

  it("follows another tab's sign-in, refresh and sign-out", () => {
    localStorage.setItem(ACCESS_KEY, 'other-tab');
    window.dispatchEvent(new StorageEvent('storage', { key: ACCESS_KEY }));
    expect(auth.token()).toBe('other-tab');

    localStorage.removeItem(ACCESS_KEY);
    window.dispatchEvent(new StorageEvent('storage', { key: ACCESS_KEY }));
    expect(auth.token()).toBeNull();
  });

  it('logout clears the session and the tenant brand', () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const theme = TestBed.inject(ThemeService);
    theme.setBrand({ primary: '#0f766e', accent: '#f59e0b' });

    auth.logout();

    expect(auth.token()).toBeNull();
    expect(localStorage.getItem(REFRESH_KEY)).toBeNull();
    expect(theme.brand()).toBeNull();
  });
});
