import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/**
 * Lets through only an Owner/Admin session. Signed out → /login. Any other role (Member) → the session is dropped and
 * /login explains there is no portal access. An expired access token passes: the first API call refreshes it.
 */
export const portalGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (auth.hasPortalAccess()) {
    return true;
  }
  const signedIn = auth.user() !== null;
  auth.clear();
  return router.createUrlTree(['/login'], signedIn ? { queryParams: { reason: 'noAccess' } } : {});
};
