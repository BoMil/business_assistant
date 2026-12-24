---
name: cross-feature-imports
description: tenant_admin_dashboard convention — code used by 2+ features moves to src/app/core/, features do not import each other; recurring review finding (Phase 4a, 4b)
metadata:
  type: project
---

In tenant_admin_dashboard, a feature importing from another feature (`../../<other-feature>/...`) has been flagged twice
(Phase 4a, then 4b events importing clients/inventory/statistics). The fix each time: move the shared bit into
`src/app/core/` (e.g. `core/tenant/transactions.ts`, `core/forms/validators.ts`).

**Why:** `.claude/rules/web.md` only states the app-vs-shared rule; the feature-vs-core rule is a team decision made
during Phase 4a review, not written in the rules.

**How to apply:** grep `from '\.\./\.\./(clients|inventory|statistics|events|users)` in new feature code and flag it
as should-fix with the concrete `core/` target. If the rule gets written into web.md, delete this memory.
