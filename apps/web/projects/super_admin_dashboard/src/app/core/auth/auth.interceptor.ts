import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL, isGatewayRequest } from 'shared/core';
import { AuthService } from './auth.service';

/** Adds the bearer token to Gateway API requests only (see `isGatewayRequest`); a 401 from them ends the session. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isGatewayRequest(req.url, inject(API_BASE_URL))) {
    return next(req);
  }
  const auth = inject(AuthService);
  const token = auth.token();
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.logout();
      }
      return throwError(() => error);
    }),
  );
};
