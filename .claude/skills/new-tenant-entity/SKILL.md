---
description: Adds a new tenant-scoped entity to a backend service — entity, EF configuration, repository, UoW property, migration, isolation test
argument-hint: <Service> <EntityName> (e.g. Business Supplier)
---

Add tenant-scoped entity: $ARGUMENTS

Worked example to copy: Business `Client` (entity, `ClientConfiguration`, `IClientRepository`/`ClientRepository`). Paths relative to `apps/backend/services/<Service>/`.

1. **Domain** — `<Service>.Domain/Entities/<EntityName>.cs`: `: Entity<Guid>`, `Guid TenantId { get; private set; }`, private setters,
   private parameterless ctor, `static Create(Guid tenantId, ...)` setting `Id = Guid.NewGuid()`. Update methods only if a use case needs them.
   If the entity is deliberately generic (serves several tenant types), document each concrete mapping in XML doc comments.
2. **Configuration** — `<Service>.Persistence/Configurations/<EntityName>Configuration.cs`: `internal sealed`, `IEntityTypeConfiguration<T>`,
   `builder.HasIndex(x => x.TenantId)`, max lengths, owned value objects. Auto-applied.
3. **DbContext** — add the `DbSet<T>` the way the existing ones are declared.
4. **Repository** — `I<EntityName>Repository` in `<Service>.Application/Repositories/` (every method takes `tenantId`),
   implementation in `<Service>.Persistence/Repositories/` filtering `x.TenantId == tenantId` in every query.
5. **UoW** — add the property to `IUnitOfWork<Service>` and the lazy `??=` line to `UnitOfWork<Service>`. No DI registration.
6. **Migration** — from `apps/backend/services/<Service>`:
   `dotnet ef migrations add Add<EntityName> --project <Service>.Persistence --startup-project <Service>.API`. Read the generated file:
   only the new table and its index, nothing unrelated.
7. **Use cases** for it via `/new-use-case`. Their integration tests must include tenant isolation.
8. Build, run tests, report.
