import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, of, switchMap, throwError } from 'rxjs';
import { API_BASE_URL, isGatewayRequest } from 'shared/core';
import { AuthService } from './auth.service';

/**
 * Adds the bearer token to Gateway API requests (see `isGatewayRequest`), except the anonymous `/identity/auth/` ones.
 * On a 401 it refreshes the tokens once (shared with other requests failing at the same time) and retries the request.
 * When the refresh is rejected (400/401) or there is no refresh token the session ends and the original error is passed
 * on; any other refresh failure (network, 5xx during a cold start) keeps the session and passes that failure on.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(API_BASE_URL);
  if (!isGatewayRequest(req.url, base) || req.url.startsWith(`${base}/identity/auth/`)) {
    return next(req);
  }
  const auth = inject(AuthService);
  const sent = auth.token();
  return next(withToken(req, sent)).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }
      // Another request already refreshed while this one was in flight: retry with that token.
      const current = auth.token();
      const fresh = current && current !== sent ? of(current) : auth.refresh();
      return fresh.pipe(
        catchError((refreshError: unknown) => {
          const transient =
            refreshError instanceof HttpErrorResponse &&
            refreshError.status !== 400 &&
            refreshError.status !== 401;
          if (transient) {
            return throwError(() => refreshError);
          }
          auth.logout();
          return throwError(() => error);
        }),
        switchMap((token) => next(withToken(req, token))),
      );
    }),
  );
};

function withToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}
