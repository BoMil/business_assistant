using System.Net.Http.Headers;

namespace Identity.IntegrationTests.Configuration;

/// <summary>
/// Base for HTTP endpoint tests: requests go through the full pipeline (JWT auth, binding,
/// validation, error mapping). The database is wiped after every test, so each test
/// arranges its own data.
/// </summary>
public abstract class BaseIntegrationTestBase(ConfigurableBackendFactory factory) : IAsyncLifetime
{
    protected readonly ConfigurableBackendFactory Factory = factory;

    /// <summary>Client authenticated as a user of <paramref name="tenantId"/> with <paramref name="role"/>.</summary>
    protected HttpClient CreateClientForTenant(Guid tenantId, string role = "Owner", Guid? userId = null) =>
        CreateClientWithToken(TestJwt.Create(tenantId, userId ?? Guid.NewGuid(), role));

    /// <summary>Client authenticated as the super admin (role=SuperAdmin, no tenantId).</summary>
    protected HttpClient CreateSuperAdminClient() => CreateClientWithToken(TestJwt.CreateSuperAdmin());

    private HttpClient CreateClientWithToken(string token)
    {
        var client = Factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    protected HttpClient CreateAnonymousClient() => Factory.CreateClient();

    public Task InitializeAsync() => Task.CompletedTask;

    public Task DisposeAsync() => Factory.ResetDatabaseAsync();
}
