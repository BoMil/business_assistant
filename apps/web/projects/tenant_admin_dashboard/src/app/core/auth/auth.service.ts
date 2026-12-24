import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, defer, finalize, map, Observable, of, share, throwError } from 'rxjs';
import { UserRole } from 'shared/api';
import { API_BASE_URL, decodeJwt } from 'shared/core';
import { ThemeService } from 'shared/ui';
import { LoginResult, RefreshTokenResult, SessionUser } from './auth.models';

const ACCESS_KEY = 'ba.tenantAdmin.accessToken';
const REFRESH_KEY = 'ba.tenantAdmin.refreshToken';

/** Roles that may use the portal. Members only use the mobile app. */
export const PORTAL_ROLES: readonly UserRole[] = ['Owner', 'Admin'];

/**
 * Tenant user session: access + refresh token from `POST /identity/auth/login`, kept in localStorage so the portal stays
 * signed in across tabs and restarts until the refresh token expires or is revoked.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly theme = inject(ThemeService);
  private readonly url = `${inject(API_BASE_URL)}/identity/auth`;
  private readonly tokenState = signal(localStorage.getItem(ACCESS_KEY));
  private refreshing: Observable<string> | null = null;

  constructor() {
    // Another tab signed in, refreshed or signed out: follow it.
    window.addEventListener('storage', ({ key }) => {
      if (key === ACCESS_KEY || key === null) {
        this.tokenState.set(localStorage.getItem(ACCESS_KEY));
      }
    });
  }

  readonly token = this.tokenState.asReadonly();

  /** From the access token's claims; null when signed out or the token is unreadable. */
  readonly user = computed<SessionUser | null>(() => {
    const token = this.tokenState();
    const claims = token ? decodeJwt<Partial<Record<string, unknown>>>(token) : null;
    const { sub, role, tenantId } = claims ?? {};
    return typeof sub === 'string' && typeof role === 'string' && typeof tenantId === 'string'
      ? { id: sub, role: role as UserRole, tenantId }
      : null;
  });

  readonly hasPortalAccess = computed(() => {
    const user = this.user();
    return user !== null && PORTAL_ROLES.includes(user.role);
  });

  login(email: string, password: string): Observable<void> {
    return this.http
      .post<LoginResult>(`${this.url}/login`, { email, password })
      .pipe(map((result) => this.store(result)));
  }

  /**
   * Exchanges the refresh token for a new pair and emits the new access token. Concurrent callers share one request,
   * since each refresh token is single-use; the request runs to the end even if they all unsubscribe, because the
   * server rotates the token either way. The refresh token is read from storage so another tab's rotation is seen,
   * and when that tab won the race (ours is rejected, storage holds a newer one) its pair is used.
   * Errors: a non-HTTP error when there is no refresh token, otherwise the refresh response's error.
   */
  refresh(): Observable<string> {
    this.refreshing ??= defer(() => {
      const token = localStorage.getItem(REFRESH_KEY);
      if (!token) {
        return throwError(() => new Error('No refresh token'));
      }
      return this.http.post<RefreshTokenResult>(`${this.url}/refresh-token`, { token }).pipe(
        map((result) => {
          this.store(result);
          return result.accessToken;
        }),
        catchError((error: unknown) => {
          const access = localStorage.getItem(ACCESS_KEY);
          if (access && localStorage.getItem(REFRESH_KEY) !== token) {
            this.tokenState.set(access);
            return of(access);
          }
          return throwError(() => error);
        }),
      );
    }).pipe(
      finalize(() => (this.refreshing = null)),
      share({ resetOnRefCountZero: false }),
    );
    return this.refreshing;
  }

  /** Forgets the session without navigating. */
  clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    this.tokenState.set(null);
  }

  logout(): void {
    this.clear();
    this.theme.clearBrand();
    void this.router.navigateByUrl('/login');
  }

  private store({ accessToken, refreshToken }: LoginResult | RefreshTokenResult): void {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
    this.tokenState.set(accessToken);
  }
}
