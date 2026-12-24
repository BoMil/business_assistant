---
name: stale-jwt-role
description: Identity access tokens live 48h (Jwt:ExpiryMinutes 2880) and carry role; role/deactivation changes don't invalidate them — check any role-gated handler for this
metadata:
  type: project
---

Access tokens are valid 2880 min (48h, set in 25717b2) and embed `role` + `tenantId`; there is no token-version/revocation check. Deactivating a user only revokes refresh tokens; changing a role revokes nothing.

**Why:** First flagged in Phase 2 review (2026-12-23): ChangeUserRole/DeactivateUser/ActivateUser/AddTenantUser trusted `user.GetRole()` from the JWT, so a demoted or deactivated Owner could still promote an accomplice and remove the real Owner for up to 48h.

Recurred in Phase 5 (2026-12-24): `UpdateMyTenant` shipped without the caller re-check even though the Phase 2 handlers have it — dev agents don't carry the pattern over to new TenantAdmin mutations on their own.

**How to apply:** For any handler whose rule depends on the caller's role or active status (tenant-admin user management, Phase 5 `PUT /tenants/me`), check whether it re-reads the caller from the DB (`Users.GetByIdAsync(callerId, tenantId)`) rather than trusting the claim. Flag if not; the policy layer (`AuthPolicies.TenantAdmin`) is still claim-based and that broader gap is a user decision.
