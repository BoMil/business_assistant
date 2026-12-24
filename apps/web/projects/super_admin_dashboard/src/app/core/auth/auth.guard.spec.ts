import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { authGuard } from './auth.guard';

/** Unsigned JWT with the given `exp` (seconds), base64url-encoded like a real one. */
function fakeJwt(exp: number): string {
  const payload = btoa(JSON.stringify({ role: 'SuperAdmin', exp }))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

describe('authGuard', () => {
  const nowSeconds = () => Math.floor(Date.now() / 1000);

  function run(): boolean | UrlTree {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    return TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  }

  beforeEach(() => sessionStorage.clear());

  it('allows a valid token', () => {
    sessionStorage.setItem('ba.superAdminToken', fakeJwt(nowSeconds() + 3600));

    expect(run()).toBe(true);
  });

  it('redirects to /login when the token is expired', () => {
    sessionStorage.setItem('ba.superAdminToken', fakeJwt(nowSeconds() - 1));

    expect(String(run())).toBe('/login');
  });

  it('redirects to /login when there is no token', () => {
    expect(String(run())).toBe('/login');
  });

  it('redirects to /login when the token is not a JWT', () => {
    sessionStorage.setItem('ba.superAdminToken', 'garbage');

    expect(String(run())).toBe('/login');
  });
});
