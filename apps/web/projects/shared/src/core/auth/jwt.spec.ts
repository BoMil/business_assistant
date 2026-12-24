import { decodeJwt } from './jwt';

function token(claims: object): string {
  const payload = btoa(JSON.stringify(claims))
    .replace(/=+$/, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `eyJhbGciOiJIUzI1NiJ9.${payload}.signature`;
}

describe('decodeJwt', () => {
  it('reads the claims of a base64url-encoded payload', () => {
    expect(decodeJwt(token({ sub: 'u1', role: 'Owner', tenantId: 't1' }))).toEqual({
      sub: 'u1',
      role: 'Owner',
      tenantId: 't1',
    });
  });

  it.each(['garbage', 'a.b.c', `x.${btoa('"text"')}.y`, ''])('returns null for %j', (value) => {
    expect(decodeJwt(value)).toBeNull();
  });
});
