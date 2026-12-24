---
name: asset-category-tenant-gap
description: Business Create/Update handlers never check that a referenced FK (Asset.CategoryId, Transaction.ClientId) belongs to the caller's tenant
metadata:
  type: project
---

Pre-existing gaps (seen 2026-12-23, Phase 3 statistics reviews):
- `CreateAssetCommandHandler`/`UpdateAssetCommandHandler` store `request.CategoryId` without checking `Category.TenantId`; `AssetRepository` + statistics queries read `a.Category.Name` via the FK only.
- `CreateTransactionCommandHandler`/`UpdateTransactionCommandHandler` store `request.ClientId` without checking `Client.TenantId`. The statistics transactions query guards the client-name subquery with `c.TenantId == tenantId`, and its integration test relies on the gap (creates a transaction pointing at another tenant's client).

**Why:** a guessed foreign Guid would leak a name. Low practical risk (Guid), but it recurs in every review touching assets/categories/clients.

**How to apply:** when a diff reads `Asset.Category` or joins `Transaction.ClientId` to `Clients`, check the read side filters by tenant; mention the root fix (validate FK tenant in Create/Update) as a nit, not a blocker. Drop each item once that validation exists.
