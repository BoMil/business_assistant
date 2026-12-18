---
paths:
  - "apps/backend/**/*.Tests/**"
  - "apps/backend/**/*.IntegrationTests/**"
---

# Backend tests

The worked example is Business: `Business.Tests` (unit) and `Business.IntegrationTests` (HTTP). Copy their shape.

## Unit tests — `X.Tests`
- xUnit, Moq, FluentAssertions **6.x** (7+ is a commercial license — never upgrade). Global usings in `ImplicitUsings.cs`.
- References only `X.Application` (add `X.Domain`/`X.Infrastructure` only if testing those layers).
- Handlers are `internal sealed`: `X.Application.csproj` carries `<InternalsVisibleTo Include="X.Tests" />`.
- Folder mirrors the code: `Application/UseCases/<UseCase>/<Handler>Tests.cs`, `<Validator>Tests.cs`.
- Mock `IUnitOfWorkX` and set up the repository properties the handler uses (`_unitOfWork.Setup(u => u.Clients).Returns(_clients.Object)`).
- Validators: `FluentValidation.TestHelper` (`TestValidate`, `ShouldHaveValidationErrorFor`).
- A handler that publishes an event: verify the `Publish` call, and that a throwing `IPublishEndpoint` does not fail the command.

## Integration tests — `X.IntegrationTests`
- `ConfigurableBackendFactory : WebApplicationFactory<Program>, IAsyncLifetime` — Testcontainers SQL Server (random port),
  in-memory config (no reliance on the gitignored `appsettings.Development.json`), MassTransit test harness instead of RabbitMQ,
  Respawn wipes the data after every test. `X.API/Program.cs` ends with `public partial class Program { }`.
- Every test class: `[Collection(ConfigurableBackendFactory.IntegrationCollection)]` and derives `BaseIntegrationTestBase`.
- Auth: `CreateClientForTenant(tenantId)` signs a JWT with `TestJwt` (same claims as Identity's `JwtProvider`).
- Each new tenant-scoped endpoint gets a **tenant isolation test**: data created by tenant A returns 404 / is absent for tenant B.
- Cover per endpoint at least: happy path, validation 400, 404 where applicable, isolation. 401 once per resource is enough.
- Assert published events with `ITestHarness.Published.Any<TEvent>(...)`.
- **Docker must be running.** Check with `docker info` first; if it is not running, say so in the report — never skip silently.

## Identity
Identity has no test projects yet. The first Identity task that needs tests creates `Identity.Tests` / `Identity.IntegrationTests`
by copying the Business projects (replace `Business` → `Identity`, add `DataProtection:StorageConnectionString` with an Azurite-format
value to the in-memory config), then adds them to `Identity.sln` with `dotnet sln add`.

## Always
- Made-up data only (`example.com` emails, fake phone numbers). Never real tenant or customer data.
- Write the tests, then run them: `dotnet test services/X/X.Tests` and `dotnet test services/X/X.IntegrationTests` (from `apps/backend`).
  Fix failures; report the final pass/fail counts.
- Test only what the change adds or fixes. No coverage sweeps of untouched code.
