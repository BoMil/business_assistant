import { UserRole } from 'shared/api';

/** `POST /auth/login` response. The tenant config is not used here — the portal loads `GET /tenants/me`. */
export interface LoginResult {
  accessToken: string;
  refreshToken: string;
}

/** `POST /auth/refresh-token` response. The refresh token rotates: the old one is revoked. */
export interface RefreshTokenResult {
  accessToken: string;
  refreshToken: string;
}

/** `GET /users/me`. */
export interface CurrentUser {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  role: UserRole;
  imgUrl: string | null;
}

/** The signed-in user as the access token's claims (`sub`, `role`, `tenantId`) describe them. */
export interface SessionUser {
  id: string;
  role: UserRole;
  tenantId: string;
}
