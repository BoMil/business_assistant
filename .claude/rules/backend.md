---
paths:
  - "apps/backend/**"
---

## Backend — Clean Architecture microservices

Two services exist today: `apps/backend/services/Identity/` and `apps/backend/services/Business/`. Both follow an identical shape, itself copied from `/Users/boki/Zepp/Zepp.WebApp`. **When adding a third microservice, copy this shape exactly** — don't improvise a new layout.

### API Gateway

`apps/backend/gateway/Gateway.API` is a YARP reverse proxy — the single entrypoint mobile/web talk to. It is **not** a Clean Architecture microservice (no Domain/Application/Persistence/Infrastructure/Presentation layers) — just one project, since it has no business logic of its own, only routing config in `appsettings.json`'s `ReverseProxy` section.

Routing is by path prefix: `/identity/**` → Identity, `/business/**` → Business (prefix stripped before forwarding via a `PathRemovePrefix` transform). Adding a new endpoint inside an existing service needs **zero** Gateway changes — only a brand new microservice needs a new Route+Cluster pair added here. Auth is untouched by the gateway: the `Authorization` header passes through as-is, each backend service still validates the JWT itself exactly as before.

Same environment-layering convention as the other services: `appsettings.json` has placeholder destination addresses, `appsettings.Development.json` overrides them for the "everything runs via `dotnet run` on host" flow (`http://localhost:5100`/`5101`), and `docker-compose.override.yml` overrides them again for the containerized flow (`http://identity.api:8080`/`http://business.api:8080`, Docker's internal DNS). Locally the Gateway itself is reachable at `http://localhost:5099` (5000 is usually taken by macOS AirPlay Receiver).

### Layer structure

Each service `X` is six projects under `apps/backend/services/X/`:

| Project | Responsibility |
|---|---|
| `X.Domain` | Entities (`Entity<TKey>` subclasses with private setters + static `Create(...)` factories), value objects, enums. No dependency on other layers. |
| `X.Application` | CQRS use cases (Commands/Queries + handlers), repository/service **interfaces**, DTOs. Depends only on `X.Domain` + `Shared.Application`/`Shared.Domain`. |
| `X.Persistence` | EF Core `DbContext`, `IEntityTypeConfiguration<T>` per entity, repository **implementations**, the Unit of Work, migrations. |
| `X.Infrastructure` | External/technical concerns: JWT issuing/validation, password hashing, blob storage clients, (future: message bus, gRPC clients). |
| `X.Presentation` | Minimal-API endpoints (`IEndpoint` classes), request DTOs, `ClaimsPrincipalExtensions`. |
| `X.API` | Composition root: `Program.cs`, `appsettings*.json`, Swagger, Dockerfile. |

Shared cross-service code lives in `apps/backend/shared/`: `Shared.Domain` (error types, `Entity`/`EntityBase`), `Shared.Application` (`ICommand`/`IQuery`, pipeline behaviors), `Shared.Presentation` (`CommonHttpErrorHandlers`).

`X.Application/UseCases/` has **one folder per use case** (e.g. `CreateAsset/`, `GetAssetById/`, `UploadImage/`), each containing a `XCommand.cs`/`XQuery.cs` (with its validator co-located in the same file) and a `XCommandHandler.cs`/`XQueryHandler.cs`. `X.Application/UseCases/Common/` holds shared DTOs used across multiple use cases. `X.Application/Repositories/` holds repository interfaces + the UoW interface. `X.Application/Services/` holds other interfaces (e.g. `IBlobStorageService`).

`X.Presentation/Endpoints/` has one folder per resource (`Assets/`, `Clients/`, `Transactions/`, `Images/`), plus `Endpoints/Common/` for `IEndpoint`, `EndpointExtensions`, `EndpointGroups`/`EndpointTags`, `ClaimsPrincipalExtensions`.

### Composition root — `Program.cs`

Identical shape in both services. **Order matters**:

```csharp
var builder = WebApplication.CreateBuilder(args);

builder.Services.ConfigureHttpJsonOptions(o =>
    o.SerializerOptions.Converters.Add(new JsonStringEnumConverter())); // enums serialize as names

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c => { /* SwaggerDoc + Bearer scheme */ }); // Swagger config lives HERE, not in X.Presentation (deliberate divergence from Zepp — see "Known divergences")

builder.Services.SetupPresentationLayer()
                .SetupPersistenceLayer(builder.Configuration)
                .SetupInfrastructureLayer(builder.Configuration)
                .SetupApplicationLayer();

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<XDbContext>();
    await dbContext.Database.MigrateAsync();   // auto-migrate on every startup, dev convenience
}

app.UseSwagger();
app.UseSwaggerUI();
app.UseExceptionHandler(...);   // BadHttpRequestException -> 400, else -> 500
app.UseAuthentication();
app.UseAuthorization();
app.SetupEndpoints();           // reflection-discovered IEndpoint classes get mapped here
app.Run();
```

What each `SetupXLayer` extension method does:
- **`X.Application.SetupApplicationLayer()`**: `AddMediatR` (scoped lifetime, registers `LoggingBehavior<,>` then `ValidationBehavior<,>` as open pipeline behaviors) + `AddValidatorsFromAssembly` (singleton).
- **`X.Persistence.SetupPersistenceLayer(configuration)`**: `AddDbContext<XDbContext>(UseSqlServer(...))` + `AddScoped<IUnitOfWorkX, UnitOfWorkX>()`. Individual repositories are **never** registered in DI — only the UoW.
- **`X.Infrastructure.SetupInfrastructureLayer(configuration)`**: JWT Bearer auth + authorization, plus service-specific infra (Identity: `IPasswordHasher`, `IJwtProvider`; Business: `BlobServiceClient` + `IBlobStorageService`).
- **`X.Presentation.SetupPresentationLayer()`**: `services.AddEndpoints(assembly)` only (reflection scan for `IEndpoint` implementers). The `app.SetupEndpoints()` call post-`Build()` is a separate extension that does `app.MapEndpoints()`.

### CQRS pattern

`ICommand<TResponse>`/`IQuery<TResponse>` (`Shared.Application/RequestTypes/`) just extend `IRequest<TResponse>` — always return `Result` or `Result<T>` (FluentResults), never a bare DTO (the `ValidationBehavior` pipeline requires `TResponse : ResultBase, new()`).

Command + validator co-located in one file:

```csharp
public record CreateClientCommand(Guid TenantId, string Name, string PhoneNumber, string Email, ...) : ICommand<Result<Guid>>;

public sealed class CreateClientCommandValidator : AbstractValidator<CreateClientCommand>
{
    public CreateClientCommandValidator()
    {
        RuleFor(x => x.Name).NotEmpty().WithMessage("Name is required");
        RuleFor(x => x.Email).NotEmpty().EmailAddress().WithMessage("A valid Email is required");
    }
}
```

Handler, own file, same folder, `internal sealed class`:

```csharp
internal sealed class CreateClientCommandHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<CreateClientCommand, Result<Guid>>
{
    public async Task<Result<Guid>> Handle(CreateClientCommand request, CancellationToken cancellationToken)
    {
        var client = Client.Create(request.TenantId, request.Name, ...);
        await unitOfWork.Clients.AddAsync(client, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok(client.Id);
    }
}
```

Not every command needs a validator (e.g. queries usually don't) — only add one when there are real rules to enforce.

### Result / error handling

Handlers return `Result.Ok(value)` / `Result.Fail(new SomeError(...))`. Error types (`Shared.Domain/Errors/`, all `FluentResults.IError`): `NotFoundError`, `ForbiddenError`, `ValidationError` (auto-populated by `ValidationBehavior`), `InternalError`, `ServiceUnavailableError`, `UserError` (defined but **not currently mapped** in the switch below — falls through to generic 400; confirm intent before relying on it).

`Shared.Presentation/ErrorHandling/CommonHttpErrorHandlers.HandleError(IError)` maps error type → HTTP status (`ValidationError`→400 with an `errors` extension, `NotFoundError`→404, `ServiceUnavailableError`→503, `InternalError`→500, `ForbiddenError`→403, else→400). Endpoints call it directly: `return CommonHttpErrorHandlers.HandleError(result.Errors[0]);` — only the first error reaches HTTP.

### Endpoint pattern

`IEndpoint` (currently duplicated verbatim per-service, see "Known divergences"):
```csharp
public interface IEndpoint { void MapEndpoint(IEndpointRouteBuilder app); }
```
`EndpointExtensions.AddEndpoints`/`MapEndpoints` reflection-scan the assembly for `IEndpoint` implementers and auto-register them — **a new endpoint needs zero manual registration**, just implement `IEndpoint`.

`EndpointGroups`/`EndpointTags` are plain `const string` classes (route prefixes / Swagger tags), one pair per service.

Typical endpoint file — static class named after the use case, nested `Endpoint : IEndpoint`, static `Handle`:
```csharp
public static class CreateClient
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app) =>
            app.MapPost(EndpointGroups.Clients, Handle).WithTags(EndpointTags.Clients).RequireAuthorization();
    }

    public static async Task<Results<Created<Guid>, ProblemHttpResult>> Handle(
        CreateClientRequest request, ClaimsPrincipal user, ISender sender, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new CreateClientCommand(user.GetTenantId(), request.Name, ...), cancellationToken);
        return result.IsSuccess
            ? TypedResults.Created($"{EndpointGroups.Clients}/{result.Value}", result.Value)
            : CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
```
Endpoints with a JSON body get a co-located `<Name>.Request.cs` record. Route params with constraints: `$"{EndpointGroups.Assets}/{{id:guid}}"`. File uploads bind `IFormFile` directly as a parameter (see `Images/UploadImage.cs`). A non-JWT, shared-secret-guarded pattern exists for CI-only routes: `.AddEndpointFilter<ApiKeyEndpointFilter>().AllowAnonymous()` (see Identity's `GetTenantConfig.cs`).

### Repository / Unit of Work ("fat UoW")

One repository interface per aggregate in `X.Application/Repositories/`. `IUnitOfWorkX` exposes every repository as a lazily-instantiated property + `SaveChangesAsync`:

```csharp
public interface IUnitOfWorkBusiness
{
    IAssetRepository Assets { get; }
    IClientRepository Clients { get; }
    ITransactionRepository Transactions { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

internal sealed class UnitOfWorkBusiness(BusinessDbContext context) : IUnitOfWorkBusiness
{
    private IAssetRepository? _assetRepository;
    public IAssetRepository Assets => _assetRepository ??= new AssetRepository(context);
    // ... one ??= line per repository
    public Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) => context.SaveChangesAsync(cancellationToken);
}
```

Only `IUnitOfWorkX` is registered in DI — repositories are never resolved from the container directly. Handlers depend only on the UoW. Zepp's `CreateResilientTransaction()`/`ClearChanges()` (retry-on-failure saga support) were deliberately **not** ported — add only if a real cross-repository transactional need appears.

### Multi-tenancy

No global EF query filter, no `ITenantContext` service — tenant scoping is **explicit everywhere**:

1. Identity's `JwtProvider` embeds a custom claim at login: `new Claim("tenantId", user.TenantId.ToString())`.
2. Each service's `ClaimsPrincipalExtensions.GetTenantId(this ClaimsPrincipal user)` reads it back (`Guid.Parse`, throws if missing).
3. Every endpoint `Handle` calls `user.GetTenantId()` and threads it into the Command/Query.
4. Every Command/Query record carries a `Guid TenantId` field; every repository method takes `tenantId` explicitly and filters with it directly in the LINQ query.
5. Every tenant-owned entity has its own `TenantId` property (set via `Create(...)`) with an EF index (`builder.HasIndex(a => a.TenantId)`).

**When adding a new tenant-scoped entity/endpoint, follow this exact chain — don't introduce a shortcut (global filter, ambient context, etc.) without discussing it first**, since it would be inconsistent with everything else in the codebase.

### Cross-service communication — event bus (MassTransit + RabbitMQ)

Identity and Business never call each other directly (no HttpClient, no gRPC) — the only link between them is publish/consume over RabbitMQ via MassTransit. This mirrors Zepp.WebApp's own pattern: Zepp uses an event bus for exactly this kind of "service A did something, service B should react" case, and has no API-key-guarded internal-HTTP tier for service-to-service calls either — internal trust is implicit (private network), not a distinct auth layer.

- Event contracts live in `apps/backend/shared/Shared.Queues` (new, dependency-free — separate from `Shared.Application` since only the publish/consume side needs it, not every use case). One record per event, e.g. `TenantNotificationRequested(Guid TenantId, Guid ExcludeUserId, string Title, string Body)`.
- **Publish**: directly from an `X.Application` command handler via MassTransit's `IPublishEndpoint` — treated the same as MediatR/FluentValidation, an abstraction package Application is allowed to reference, not a concrete infra implementation. Wrap the `Publish` call in try/catch and swallow failures — a broker outage must not fail the primary create operation; the notification is a side effect, not part of that operation's success criteria.
- **Consume**: a plain `IConsumer<T>` in `X.Infrastructure/Messaging/` that immediately hands off to a MediatR command via `ISender.Send(...)` — no business logic in the consumer itself, same discipline as an endpoint's `Handle` method.
- Bus wiring (`AddMassTransit` + `UsingRabbitMq`) lives in each service's `X.Infrastructure/DependencyInjection.cs`. Config keys `RabbitMq:Host/Username/Password` follow the usual placeholder (`appsettings.json`) / dev-value (`appsettings.Development.json`) / env-var (`docker-compose.override.yml`) convention — dev credentials are RabbitMQ's own default `guest`/`guest`, a throwaway, not a real secret.
- **No outbox, no sagas.** Zepp's outbox is per-tenant-database-specific (MassTransit's EF outbox, one per tenant DB) — doesn't map here since this repo uses one shared database with `TenantId` columns, not database-per-tenant (see below for why). A message lost to broker downtime is an accepted v1 gap, not silently patched over.

First (and so far only) use: `CreateTransactionCommandHandler`/`CreateAssetCommandHandler` (Business) publish `TenantNotificationRequested` after save; Identity's `TenantNotificationRequestedConsumer` reacts via `BroadcastTenantNotificationCommand`, pushing to every other tenant user's registered devices. See `README.md`'s "Push Notifications" section for the full picture including the mobile side.

### EF Core conventions

- `DbContext` in `X.Persistence/XDbContext.cs`, primary-constructor style, `OnModelCreating` calls `modelBuilder.ApplyConfigurationsFromAssembly(...)`.
- One `internal sealed class XConfiguration : IEntityTypeConfiguration<X>` per entity in `X.Persistence/Configurations/` — auto-applied, no manual registration.
- New migration:
  ```bash
  cd apps/backend/services/Business   # or Identity
  dotnet ef migrations add MigrationName --project Business.Persistence --startup-project Business.API
  ```
- Migrations auto-apply on every startup via `dbContext.Database.MigrateAsync()` in `Program.cs` — no manual `dotnet ef database update` needed for local dev.

### Secrets & configuration

- `appsettings.json` — **placeholders only**, committed to git (`"CHANGE_ME_IN_PRODUCTION_USE_KEY_VAULT"`).
- `appsettings.Development.json` — real *local* dev values are OK here **only if they're throwaway** (e.g. the shared dev JWT secret, the docker-compose SQL Server SA password) — never a real external/cloud credential.
- `dotnet user-secrets` — required for any genuine external/cloud credential even in dev (e.g. Business's Azure Blob Storage connection string). Not every service needs this — Identity currently has no `UserSecretsId` because it has no such credential yet.
- `docker-compose.override.yml` — env var overrides for the Docker path (`ConnectionStrings__XDb`, `Jwt__Secret`, using ASP.NET Core's `__` nested-config convention). A value that must stay a real secret (not a throwaway dev value) is threaded through the gitignored root `.env` file instead of being inlined here — see `BLOB_STORAGE_CONNECTION_STRING` in `docker-compose.override.yml` / `.env.example`.
- **Never register a client for an external service (Blob, future message bus, etc.) as an *eagerly-constructed* singleton** (`AddSingleton(new XClient(...))`) — an invalid/missing config value then crashes the entire API at startup, even for endpoints unrelated to that service. Use a factory registration (`AddSingleton(_ => new XClient(...))`) so the value is only touched on first actual use.

### Known divergences from the Zepp reference (intentional or open TODOs — don't silently "fix")

- **`IEndpoint`/`EndpointExtensions` are duplicated per-service** instead of living once in `Shared.Presentation`, as they do in Zepp. Identity's copy of `IEndpoint.cs` has a doc-comment flagging this: *"When a second microservice is added, this interface should be moved to Shared.Presentation."* That second service (Business) now exists — this is a live, acknowledged TODO. Ask before extracting it (touches both services).
- **Swagger setup lives in `X.API/Program.cs`**, not in `X.Presentation/DependencyInjection.cs` like Zepp does it. Both services agree on this — a considered choice, not an inconsistency.
- **No gRPC, OpenTelemetry, Key Vault, outbox/sagas, or health checks yet** — Zepp's `Products.Infrastructure` wires all of these; Identity/Business don't. If a task needs one of these, Zepp's `Products.Infrastructure/DependencyInjection.cs` is the reference to adapt, not something to invent from scratch. (A message bus — MassTransit + RabbitMQ — was added; see "Cross-service communication" above. It's intentionally narrower than Zepp's usage: no outbox, no sagas, one event type so far.) Sentry was also added: `builder.UseSentryIfEnabled("<Service>")` (`Shared.Presentation/Extensions/SentryExtensions.cs`) at the top of each `Program.cs` — on in every environment except Development, DSN from configuration/Key Vault. A new microservice calls it the same way.
- **`UserError`** is defined in `Shared.Domain/Errors` but not handled in `CommonHttpErrorHandlers.HandleError`'s switch (falls to generic 400).

