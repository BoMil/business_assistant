/**
 * True for Gateway API requests (`{base}/identity/…`, `{base}/business/…`) — the only ones that get the bearer token.
 * Matching the service prefix, not just the base, keeps the token off other hosts when the base is `''` and off
 * look-alike origins (`:5099` vs `:50990`).
 */
export function isGatewayRequest(url: string, base: string): boolean {
  return url.startsWith(`${base}/identity/`) || url.startsWith(`${base}/business/`);
}
