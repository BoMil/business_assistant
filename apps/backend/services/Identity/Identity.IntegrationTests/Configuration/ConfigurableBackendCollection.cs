namespace Identity.IntegrationTests.Configuration;

/// <summary>
/// One SQL Server container and one host for the whole suite. Every test class carries
/// <c>[Collection(ConfigurableBackendFactory.IntegrationCollection)]</c>.
/// </summary>
[CollectionDefinition(ConfigurableBackendFactory.IntegrationCollection)]
public class ConfigurableBackendCollection : ICollectionFixture<ConfigurableBackendFactory>;
