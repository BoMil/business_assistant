import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { AuthService } from '../auth/auth.service';
import { CurrentTenant } from './current-tenant';

const TENANT_ME = 'http://api/identity/tenants/me';

/** Unsigned JWT with the given claims, base64url-encoded like a real one. */
function fakeJwt(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

const token = (tenantId: string) => fakeJwt({ sub: 'u1', role: 'Owner', tenantId });

describe('CurrentTenant', () => {
  let backend: HttpTestingController;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api' },
      ],
    });
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('does not request while signed out, and never shows the previous tenant after signing in to another', async () => {
    const stable = () => TestBed.inject(ApplicationRef).whenStable();
    const auth = TestBed.inject(AuthService);
    const tenant = TestBed.inject(CurrentTenant).resource;
    TestBed.tick();
    backend.expectNone(TENANT_ME);

    auth.login('a@x.rs', 'pw').subscribe();
    backend
      .expectOne('http://api/identity/auth/login')
      .flush({ accessToken: token('A'), refreshToken: 'r' });
    TestBed.tick();
    backend.expectOne(TENANT_ME).flush({ name: 'Tenant A' });
    await stable();
    expect(tenant.value()?.name).toBe('Tenant A');

    auth.clear();
    TestBed.tick();
    expect(tenant.value()).toBeUndefined();
    backend.expectNone(TENANT_ME);

    auth.login('b@x.rs', 'pw').subscribe();
    backend
      .expectOne('http://api/identity/auth/login')
      .flush({ accessToken: token('B'), refreshToken: 'r' });
    TestBed.tick();
    expect(tenant.value()).toBeUndefined();
    backend.expectOne(TENANT_ME).flush({ name: 'Tenant B' });
    await stable();
    expect(tenant.value()?.name).toBe('Tenant B');
  });
});
