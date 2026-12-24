import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { portalGuard } from './portal.guard';

/** Unsigned JWT with the given claims, base64url-encoded like a real one. */
function fakeJwt(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

describe('portalGuard', () => {
  function run(): boolean | UrlTree {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    return TestBed.runInInjectionContext(() =>
      portalGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    ) as boolean | UrlTree;
  }

  function signIn(role: string): void {
    localStorage.setItem(
      'ba.tenantAdmin.accessToken',
      fakeJwt({ sub: 'u1', role, tenantId: 't1', exp: 1 }),
    );
    localStorage.setItem('ba.tenantAdmin.refreshToken', 'refresh');
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    localStorage.clear();
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each(['Owner', 'Admin'])('lets an %s through, even with an expired access token', (role) => {
    signIn(role);

    expect(run()).toBe(true);
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBe('refresh');
  });

  it('drops a Member session and sends it to /login with the no-access reason', () => {
    signIn('Member');

    expect(String(run())).toBe('/login?reason=noAccess');
    expect(localStorage.getItem('ba.tenantAdmin.accessToken')).toBeNull();
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBeNull();
  });

  it('redirects a super-admin token (no tenant) to /login', () => {
    localStorage.setItem(
      'ba.tenantAdmin.accessToken',
      fakeJwt({ sub: '00000000-0000-0000-0000-000000000000', role: 'SuperAdmin' }),
    );

    expect(String(run())).toBe('/login');
    expect(localStorage.getItem('ba.tenantAdmin.accessToken')).toBeNull();
  });

  it('redirects to /login when signed out', () => {
    expect(String(run())).toBe('/login');
  });

  it('redirects to /login and clears storage when the token is not a JWT', () => {
    localStorage.setItem('ba.tenantAdmin.accessToken', 'garbage');
    localStorage.setItem('ba.tenantAdmin.refreshToken', 'refresh');

    expect(String(run())).toBe('/login');
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBeNull();
  });
});
