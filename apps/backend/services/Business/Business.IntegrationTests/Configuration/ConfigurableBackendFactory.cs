using MassTransit;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Respawn;
using Testcontainers.MsSql;

namespace Business.IntegrationTests.Configuration;

/// <summary>
/// Hosts Business.API in-process against a throwaway SQL Server container (Docker must be running).
/// Program.cs migrates the database on startup, so no schema setup is needed here.
///
/// Differences from Zepp's factory, on purpose:
/// - The container gets a random host port, so it never collides with docker-compose's ba-db on 1433.
/// - No RabbitMQ container: MassTransit's in-memory test harness replaces the transport, and
///   tests assert published events through <see cref="MassTransit.Testing.ITestHarness"/>.
/// - Config comes from an in-memory source, not appsettings.Development.json (gitignored, absent on CI).
/// </summary>
public sealed class ConfigurableBackendFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string IntegrationCollection = "Business Integration Collection";

    private readonly MsSqlContainer _msSqlContainer =
        new MsSqlBuilder("mcr.microsoft.com/mssql/server:2022-latest").Build();

    private Respawner? _respawner;

    private string ConnectionString =>
        _msSqlContainer.GetConnectionString().Replace("Database=master", "Database=BusinessDb");

    public Task InitializeAsync() => _msSqlContainer.StartAsync();

    public new async Task DisposeAsync()
    {
        await base.DisposeAsync();
        await _msSqlContainer.DisposeAsync();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        builder.ConfigureAppConfiguration((_, config) => config.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["ConnectionStrings:BusinessDb"] = ConnectionString,
            ["Jwt:Secret"] = TestJwt.Secret,
            ["Jwt:Issuer"] = TestJwt.Issuer,
            ["Jwt:Audience"] = TestJwt.Audience,
            // Empty DSN disables Sentry (UseSentryIfEnabled turns it on outside Development).
            ["Sentry:Dsn"] = "",
        }));

        builder.ConfigureTestServices(services => services.AddMassTransitTestHarness());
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
