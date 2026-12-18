using System.Net.Http.Headers;

namespace Business.IntegrationTests.Configuration;

/// <summary>
/// Base for HTTP endpoint tests: requests go through the full pipeline (JWT auth, binding,
/// validation, error mapping). The database is wiped after every test, so each test
/// arranges its own data.
/// </summary>
public abstract class BaseIntegrationTestBase(ConfigurableBackendFactory factory) : IAsyncLifetime
{
    protected readonly ConfigurableBackendFactory Factory = factory;

    /// <summary>Client authenticated as a user of <paramref name="tenantId"/>.</summary>
    protected HttpClient CreateClientForTenant(Guid tenantId, Guid? userId = null)
    {
        var client = Factory.CreateClient();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", TestJwt.Create(tenantId, userId ?? Guid.NewGuid()));
        return client;
    }

    protected HttpClient CreateAnonymousClient() => Factory.CreateClient();

    public Task InitializeAsync() => Task.CompletedTask;

    public Task DisposeAsync() => Factory.ResetDatabaseAsync();
}
