using System.Net;
using System.Net.Http.Json;
using Business.IntegrationTests.Configuration;

namespace Business.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class AssetEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    private static object AssetBody(Guid? categoryId) => new
    {
        name = "Stolica", categoryId, description = (string?)null,
        salePrice = (decimal?)null, rentalPrice = 10m, stockCount = 5, imgUrl = (string?)null,
    };

    private static async Task<Guid> CreateCategory(HttpClient http)
    {
        var response = await http.PostAsJsonAsync("categories", new { name = "Stolice", imgUrl = (string?)null });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    [Fact]
    public async Task Create_with_another_tenants_category_returns_404()
    {
        var foreignCategory = await CreateCategory(CreateClientForTenant(Guid.NewGuid()));

        var response = await CreateClientForTenant(Guid.NewGuid()).PostAsJsonAsync("assets", AssetBody(foreignCategory));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Create_with_own_category_returns_201()
    {
        var http = CreateClientForTenant(Guid.NewGuid());

        var response = await http.PostAsJsonAsync("assets", AssetBody(await CreateCategory(http)));

        response.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    [Fact]
    public async Task Update_with_another_tenants_category_returns_404_and_own_category_204()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await (await http.PostAsJsonAsync("assets", AssetBody(null))).Content.ReadFromJsonAsync<Guid>();
        var foreignCategory = await CreateCategory(CreateClientForTenant(Guid.NewGuid()));

        (await http.PutAsJsonAsync($"assets/{assetId}", AssetBody(foreignCategory))).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await http.PutAsJsonAsync($"assets/{assetId}", AssetBody(await CreateCategory(http)))).StatusCode.Should().Be(HttpStatusCode.NoContent);
    }
}
