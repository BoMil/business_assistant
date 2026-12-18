---
description: Adds a backend use case end to end — Command/Query + validator + handler, minimal-API endpoint, unit and integration tests
argument-hint: <Service> <UseCaseName> (e.g. Business ArchiveClient)
---

Add use case: $ARGUMENTS

Worked example to copy: Business `CreateClient` / `GetClientById`. Paths below are relative to `apps/backend/services/<Service>/`.

1. **Application** — `<Service>.Application/UseCases/<UseCaseName>/`:
   - `<UseCaseName>Command.cs` (or `Query.cs`): `public record ... : ICommand<Result<T>>` / `IQuery<Result<T>>`, first fields
     `Guid TenantId` (and `Guid UserId` if the handler needs the caller). Validator in the same file, only if there are real rules.
   - `<UseCaseName>CommandHandler.cs`: `internal sealed class ...(IUnitOfWork<Service> unitOfWork) : IRequestHandler<...>`.
     Missing entity → `Result.Fail(new NotFoundError(...))`. Write → `SaveChangesAsync` once at the end.
   - New DTO shared by several use cases → `UseCases/Common/`.
2. **Repository** — a new query method goes on the existing `I<Entity>Repository` + its implementation in
   `<Service>.Persistence/Repositories/`, taking `tenantId` and filtering by it. No new DI registration.
3. **Endpoint** — `<Service>.Presentation/Endpoints/<Resource>/<UseCaseName>.cs`: static class, nested `Endpoint : IEndpoint`,
   static `Handle` reading `user.GetTenantId()`, `.WithTags(...)`, `.RequireAuthorization()`. JSON body →
   `<UseCaseName>.Request.cs`. New resource → add its constant to `EndpointGroups`/`EndpointTags`. Nothing to register.
4. **Unit tests** — `<Service>.Tests/Application/UseCases/<UseCaseName>/`: handler (success, not found / failure paths,
   tenant passed to the repository) and validator rules.
5. **Integration tests** — `<Service>.IntegrationTests/Http/<Resource>EndpointTests.cs` (extend the existing file for the
   resource): happy path, 400, 404 where applicable, tenant isolation.
6. **Mobile** needs it? Add the path to `APIEndpoints` only when the mobile side is part of the task.
7. Build, run both test projects (integration only if `docker info` succeeds), fix, report.
