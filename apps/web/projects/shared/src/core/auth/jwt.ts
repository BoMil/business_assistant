/** The JWT payload, decoded locally without verifying the signature; null when the token is not a readable JWT. */
export function decodeJwt<T = Record<string, unknown>>(token: string): T | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const claims: unknown = JSON.parse(atob(payload));
    return typeof claims === 'object' && claims !== null ? (claims as T) : null;
  } catch {
    return null;
  }
}
