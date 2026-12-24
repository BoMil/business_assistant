---
name: identitymodel-version-mix
description: Backend resolves System.IdentityModel.Tokens.Jwt 7.1.2 alongside Microsoft.IdentityModel.* 8.14.0 — older than any review diff, not caused by them
metadata:
  type: project
---

Both services resolve System.IdentityModel.Tokens.Jwt 7.1.2 (comes in through JwtBearer 8.0.14 -> OpenIdConnect 7.1.2) together with Microsoft.IdentityModel.Tokens/JsonWebTokens 8.14.0 (comes in through MediatR 14.1.0 / AutoMapper 16.1.1). The mix has existed since the Business service was added (commit 28dd188).

**Why:** In production, only JwtProvider's `JwtSecurityTokenHandler.WriteToken` touches the 7.x handler. Validation goes through JwtBearer's default JsonWebTokenHandler, which is 8.x and consistent. `ReadJwtToken` dropping claims only matters in tests.

**How to apply:** Don't flag the mix as a blocker in an unrelated diff. Mention it as a separate follow-up: pin Jwt to 8.14.0, or switch JwtProvider to JsonWebTokenHandler. Flag it for real only if a diff adds production code that reads tokens through JwtSecurityTokenHandler.
