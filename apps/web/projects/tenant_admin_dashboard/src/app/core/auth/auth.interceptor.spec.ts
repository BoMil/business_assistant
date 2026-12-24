import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { API_BASE_URL } from 'shared/core';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const BASE = 'http://api:5099';
const USERS = `${BASE}/identity/users`;
const REFRESH = `${BASE}/identity/auth/refresh-token`;
const unauthorized = { status: 401, statusText: 'Unauthorized' };

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    localStorage.clear();
    localStorage.setItem('ba.tenantAdmin.accessToken', 'old-access');
    localStorage.setItem('ba.tenantAdmin.refreshToken', 'old-refresh');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  });

  afterEach(() => {
    backend.verify();
    vi.unstubAllGlobals();
  });

  /** Sends a GET and returns its outcome once the backend answers. */
  function get(url: string) {
    const outcome: { body?: unknown; error?: unknown } = {};
    http.get(url).subscribe({
      next: (body) => (outcome.body = body),
      error: (error: unknown) => (outcome.error = error),
    });
    return outcome;
  }

  it('adds the access token to Gateway requests only', () => {
    get(USERS);
    get(`${BASE}/business/assets`);
    get('i18n/sr.json');

    expect(backend.expectOne(USERS).request.headers.get('Authorization')).toBe('Bearer old-access');
    expect(backend.expectOne(`${BASE}/business/assets`).request.headers.get('Authorization')).toBe(
      'Bearer old-access',
    );
    expect(backend.expectOne('i18n/sr.json').request.headers.has('Authorization')).toBe(false);
  });

  it('does not add the token to login or refresh', () => {
    http.post(`${BASE}/identity/auth/login`, {}).subscribe();

    const req = backend.expectOne(`${BASE}/identity/auth/login`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({});
  });

  it('on 401 refreshes once, stores the new tokens and retries with the new access token', () => {
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, unauthorized);

    const refresh = backend.expectOne(REFRESH);
    expect(refresh.request.body).toEqual({ token: 'old-refresh' });
    refresh.flush({ accessToken: 'new-access', refreshToken: 'new-refresh' });

    const retry = backend.expectOne(USERS);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-access');
    retry.flush([{ id: 'u1' }]);

    expect(outcome.body).toEqual([{ id: 'u1' }]);
    expect(localStorage.getItem('ba.tenantAdmin.accessToken')).toBe('new-access');
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBe('new-refresh');
  });

  it('shares one refresh between requests that fail at the same time', () => {
    const first = get(USERS);
    const second = get(`${BASE}/identity/tenants/me`);
    backend.expectOne(USERS).flush(null, unauthorized);
    backend.expectOne(`${BASE}/identity/tenants/me`).flush(null, unauthorized);

    backend.expectOne(REFRESH).flush({ accessToken: 'new-access', refreshToken: 'new-refresh' });

    backend.expectOne(USERS).flush('users');
    backend.expectOne(`${BASE}/identity/tenants/me`).flush('tenant');
    expect(first.body).toBe('users');
    expect(second.body).toBe('tenant');
  });

  it('retries without refreshing when another request already refreshed', () => {
    const late = get(USERS);
    const early = get(`${BASE}/identity/tenants/me`);
    backend.expectOne(`${BASE}/identity/tenants/me`).flush(null, unauthorized);
    backend.expectOne(REFRESH).flush({ accessToken: 'new-access', refreshToken: 'new-refresh' });
    backend.expectOne(`${BASE}/identity/tenants/me`).flush('tenant');

    // Sent with the old token before the refresh, answered after it.
    backend.expectOne(USERS).flush(null, unauthorized);

    backend.expectNone(REFRESH);
    const retry = backend.expectOne(USERS);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer new-access');
    retry.flush('users');
    expect(early.body).toBe('tenant');
    expect(late.body).toBe('users');
  });

  it('when the refresh fails, ends the session and passes on the original 401', () => {
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, unauthorized);

    backend
      .expectOne(REFRESH)
      .flush(
        { title: 'Refresh token is invalid or expired.' },
        { status: 400, statusText: 'Bad Request' },
      );

    expect((outcome.error as { status: number }).status).toBe(401);
    expect(TestBed.inject(AuthService).token()).toBeNull();
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('keeps the session when the refresh fails for another reason (cold start)', () => {
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, unauthorized);

    backend.expectOne(REFRESH).flush(null, { status: 503, statusText: 'Service Unavailable' });

    expect((outcome.error as { status: number }).status).toBe(503);
    expect(localStorage.getItem('ba.tenantAdmin.accessToken')).toBe('old-access');
    expect(localStorage.getItem('ba.tenantAdmin.refreshToken')).toBe('old-refresh');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ends the session without a request when there is no refresh token', () => {
    localStorage.removeItem('ba.tenantAdmin.refreshToken');
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, unauthorized);

    backend.expectNone(REFRESH);
    expect((outcome.error as { status: number }).status).toBe(401);
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('does not refresh again when the retry also gets a 401', () => {
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, unauthorized);
    backend.expectOne(REFRESH).flush({ accessToken: 'new-access', refreshToken: 'new-refresh' });

    backend.expectOne(USERS).flush(null, unauthorized);

    backend.expectNone(REFRESH);
    expect((outcome.error as { status: number }).status).toBe(401);
  });

  it('passes other errors through without refreshing', () => {
    const outcome = get(USERS);
    backend.expectOne(USERS).flush(null, { status: 403, statusText: 'Forbidden' });

    backend.expectNone(REFRESH);
    expect((outcome.error as { status: number }).status).toBe(403);
    expect(localStorage.getItem('ba.tenantAdmin.accessToken')).toBe('old-access');
  });
});
