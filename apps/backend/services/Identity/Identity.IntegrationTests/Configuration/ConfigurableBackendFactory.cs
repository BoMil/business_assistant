using MassTransit;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Respawn;
using Testcontainers.MsSql;

namespace Identity.IntegrationTests.Configuration;

/// <summary>
/// Hosts Identity.API in-process against a throwaway SQL Server container (Docker must be running).
/// Program.cs migrates the database on startup, so no schema setup is needed here.
/// Same shape as Business.IntegrationTests' factory — see there for why it differs from Zepp's.
/// </summary>
public sealed class ConfigurableBackendFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string IntegrationCollection = "Identity Integration Collection";

    public const string SuperAdminEmail = "superadmin@example.com";
    public const string SuperAdminPassword = "test-super-admin-pass";

    // BCrypt hash of SuperAdminPassword (htpasswd -bnBC 11 "" 'test-super-admin-pass').
    private const string SuperAdminPasswordHash = "$2y$11$Xb7.rNv9JoS.zBYb.B6eCODk0.twLNVuIyZK07KjV.832LBP0UQ52";

    private readonly MsSqlContainer _msSqlContainer =
        new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();

    private Respawner? _respawner;

    private string ConnectionString =>
        _msSqlContainer.GetConnectionString().Replace("Database=master", "Database=IdentityDb");

    public Task InitializeAsync() => _msSqlContainer.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _msSqlContainer.DisposeAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        // Azurite's well-known dev account — only parsed at startup; never reached, since the
        // data protection provider is replaced with an in-memory one below. UseSetting, not the
        // in-memory collection: SetupInfrastructureLayer reads it before ConfigureAppConfiguration applies.
        builder.UseSetting("DataProtection:StorageConnectionString",
            "DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://127.0.0.1:10000/devstoreaccount1;");

        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:IdentityDb"] = ConnectionString,
            ["Jwt:Secret"] = TestJwt.Secret,
            ["Jwt:Issuer"] = TestJwt.Issuer,
            ["Jwt:Audience"] = TestJwt.Audience,
            ["Jwt:ExpiryMinutes"] = "60",
            ["SuperAdmin:Email"] = SuperAdminEmail,
            ["SuperAdmin:PasswordHash"] = SuperAdminPasswordHash,
            // Empty DSN disables Sentry (UseSentryIfEnabled turns it on outside Development).
            ["Sentry:Dsn"] = "",
        }));

        builder.ConfigureTestServices(services =>
        {
            services.AddMassTransitTestHarness();
            // In-memory keys, so FirebaseCredentialProtector works without a blob-backed key ring.
            services.AddSingleton<IDataProtectionProvider>(new EphemeralDataProtectionProvider());
        });
    }

    /// <summary>Deletes every row (keeps the schema). Called after each test.</summary>
    public async Task ResetDatabaseAsync()
    {
        await using var connection = new SqlConnection(ConnectionString);
        await connection.OpenAsync();

        _respawner ??= await Respawner.CreateAsync(connection, new RespawnerOptions
        {
            DbAdapter = DbAdapter.SqlServer,
            TablesToIgnore = ["__EFMigrationsHistory"],
        });

        await _respawner.ResetAsync(connection);
    }
}
