import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  const payload = btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }));
  const token = `header.${payload}.signature`;
  let http: HttpClient;
  let backend: HttpTestingController;

  function setup(base: string): void {
    sessionStorage.clear();
    sessionStorage.setItem('ba.superAdminToken', token);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: base },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  }

  /** Sends a GET and returns the Authorization header the backend received (null when absent). */
  function authHeaderFor(url: string): string | null {
    http.get(url).subscribe();
    const req = backend.expectOne(url);
    const header = req.request.headers.get('Authorization');
    req.flush({});
    return header;
  }

  afterEach(() => backend.verify());

  describe('with an absolute base', () => {
    beforeEach(() => setup('http://api:5099'));

    it('adds the bearer token to /identity and /business requests', () => {
      expect(authHeaderFor('http://api:5099/identity/tenants')).toBe(`Bearer ${token}`);
      expect(authHeaderFor('http://api:5099/business/assets')).toBe(`Bearer ${token}`);
    });

    it('leaves other requests alone, including a look-alike origin', () => {
      expect(authHeaderFor('i18n/sr.json')).toBeNull();
      expect(authHeaderFor('http://api:50990/identity/tenants')).toBeNull();
      expect(authHeaderFor('http://api:5099/other')).toBeNull();
    });

    it('on 401 clears the session and redirects to /login', () => {
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
      let failed = false;

      http.get('http://api:5099/identity/tenants').subscribe({ error: () => (failed = true) });
      backend
        .expectOne('http://api:5099/identity/tenants')
        .flush(null, { status: 401, statusText: 'Unauthorized' });

      expect(failed).toBe(true);
      expect(sessionStorage.getItem('ba.superAdminToken')).toBeNull();
      expect(TestBed.inject(AuthService).token()).toBeNull();
      expect(navigate).toHaveBeenCalledWith('/login');
    });

    it('does not end the session on other errors', () => {
      http.get('http://api:5099/identity/tenants').subscribe({ error: () => undefined });
      backend
        .expectOne('http://api:5099/identity/tenants')
        .flush(null, { status: 403, statusText: 'Forbidden' });

      expect(sessionStorage.getItem('ba.superAdminToken')).toBe(token);
    });
  });

  describe("with an empty base ('')", () => {
    beforeEach(() => setup(''));

    it('adds the token to a relative /identity URL', () => {
      expect(authHeaderFor('/identity/tenants')).toBe(`Bearer ${token}`);
    });

    it('does not add it to i18n or foreign absolute URLs', () => {
      expect(authHeaderFor('i18n/sr.json')).toBeNull();
      expect(authHeaderFor('https://example.com/identity/tenants')).toBeNull();
    });
  });
});
