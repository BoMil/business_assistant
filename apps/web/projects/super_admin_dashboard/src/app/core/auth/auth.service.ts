import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { map, Observable } from 'rxjs';
import { API_BASE_URL, decodeJwt } from 'shared/core';

const STORAGE_KEY = 'ba.superAdminToken';

/**
 * Super-admin session: the access token from `POST /identity/auth/super-admin/login`, kept in sessionStorage.
 * There is no refresh token — once `exp` passes the session is over.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly apiBaseUrl = inject(API_BASE_URL);
  private readonly tokenState = signal(sessionStorage.getItem(STORAGE_KEY));

  readonly token = this.tokenState.asReadonly();

  isAuthenticated(): boolean {
    const token = this.tokenState();
    return token !== null && !isExpired(token);
  }

  login(email: string, password: string): Observable<void> {
    return this.http
      .post<{ accessToken: string }>(`${this.apiBaseUrl}/identity/auth/super-admin/login`, {
        email,
        password,
      })
      .pipe(
        map(({ accessToken }) => {
          sessionStorage.setItem(STORAGE_KEY, accessToken);
          this.tokenState.set(accessToken);
        }),
      );
  }

  logout(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.tokenState.set(null);
    void this.router.navigateByUrl('/login');
  }
}

/** True when the JWT's `exp` claim is missing, unreadable or in the past. */
export function isExpired(token: string, now = Date.now()): boolean {
  const exp = decodeJwt<{ exp?: unknown }>(token)?.exp;
  return typeof exp !== 'number' || exp * 1000 <= now;
}
