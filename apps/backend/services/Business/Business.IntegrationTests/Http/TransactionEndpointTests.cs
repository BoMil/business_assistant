using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using Business.IntegrationTests.Configuration;

namespace Business.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class TransactionEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    private static readonly DateTime March = new(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static async Task<Guid> CreateAsset(HttpClient http)
    {
        var response = await http.PostAsJsonAsync("assets", new
        {
            name = "Stolica", categoryId = (Guid?)null, description = (string?)null,
            salePrice = (decimal?)null, rentalPrice = 10m, stockCount = 1000, imgUrl = (string?)null,
        });
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static async Task<Guid> CreateClient(HttpClient http, string name = "Pera Peric")
    {
        var response = await http.PostAsJsonAsync("clients", new
        {
            name, phoneNumber = "+381601234567", email = "pera@example.com",
            locationAddress = (string?)null, locationLatitude = (double?)null, locationLongitude = (double?)null, description = (string?)null,
        });
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static object Body(string type, DateTime? from, DateTime? to, Guid? clientId, Guid assetId, string title = "Proslava") => new
    {
        type, title, description = (string?)null, from, to,
        locationAddress = (string?)null, locationLatitude = (double?)null, locationLongitude = (double?)null,
        clientId,
        assets = new[] { new { assetId, quantity = 1, price = 100m } },
        costs = Array.Empty<object>(),
    };

    private static async Task<Guid> CreateTransaction(
        HttpClient http, string type, DateTime? from, DateTime? to, Guid assetId, Guid? clientId = null, string title = "Proslava")
    {
        var response = await http.PostAsJsonAsync("transactions", Body(type, from, to, clientId, assetId, title));
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static async Task<List<TransactionDto>> List(HttpClient http, string query = "") =>
        (await http.GetFromJsonAsync<PagedResult<TransactionDto>>($"transactions?pageSize=100{query}", Json))!.Items;

    private static string Utc(DateTime value) => Uri.EscapeDataString(value.ToString("O"));

    // --- Tenant ownership of referenced ids ---

    [Theory]
    [InlineData("Rental", true)]
    [InlineData("Rental", false)]
    [InlineData("Sale", false)]
    public async Task Create_with_another_tenants_asset_returns_404(string type, bool withTo)
    {
        var foreignAsset = await CreateAsset(CreateClientForTenant(Guid.NewGuid()));

        var response = await CreateClientForTenant(Guid.NewGuid())
            .PostAsJsonAsync("transactions", Body(type, March, withTo ? March.AddHours(5) : null, null, foreignAsset));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Create_with_another_tenants_client_returns_404()
    {
        var foreignClient = await CreateClient(CreateClientForTenant(Guid.NewGuid()));
        var http = CreateClientForTenant(Guid.NewGuid());

        var response = await http.PostAsJsonAsync("transactions", Body("Rental", March, March.AddHours(5), foreignClient, await CreateAsset(http)));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Create_with_own_client_and_asset_returns_201()
    {
        var http = CreateClientForTenant(Guid.NewGuid());

        await CreateTransaction(http, "Sale", March, null, await CreateAsset(http), await CreateClient(http));
    }

    [Fact]
    public async Task Update_with_another_tenants_client_or_asset_returns_404()
    {
        var other = CreateClientForTenant(Guid.NewGuid());
        var foreignClient = await CreateClient(other);
        var foreignAsset = await CreateAsset(other);
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var id = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId);

        (await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, March.AddHours(5), foreignClient, assetId)))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, null, null, foreignAsset)))
            .StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, March.AddHours(5), await CreateClient(http), assetId)))
            .StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Update_keeping_a_deleted_client_still_succeeds()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var clientId = await CreateClient(http);
        var id = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId, clientId);
        (await http.DeleteAsync($"clients/{clientId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var response = await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, March.AddHours(5), clientId, assetId, "Izmenjeno"));

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    // --- Removed (soft-deleted) assets ---

    [Fact]
    public async Task Create_with_a_removed_asset_returns_404()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        (await http.DeleteAsync($"assets/{assetId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var response = await http.PostAsJsonAsync("transactions", Body("Rental", March, March.AddHours(5), null, assetId));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Update_keeping_a_removed_asset_still_succeeds()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var id = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId);
        (await http.DeleteAsync($"assets/{assetId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var response = await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, March.AddHours(5), null, assetId, "Izmenjeno"));

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Update_adding_a_removed_asset_returns_404()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var removedAssetId = await CreateAsset(http);
        var id = await CreateTransaction(http, "Rental", March, March.AddHours(5), await CreateAsset(http));
        (await http.DeleteAsync($"assets/{removedAssetId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var response = await http.PutAsJsonAsync($"transactions/{id}", Body("Rental", March, March.AddHours(5), null, removedAssetId));

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    // --- GET /transactions filters ---

    [Fact]
    public async Task List_without_filters_returns_every_transaction_of_the_tenant_with_client_name()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var clientId = await CreateClient(http, "Mika Mikic");
        var withClient = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId, clientId);
        var cancelled = await CreateTransaction(http, "Rental", March.AddDays(1), March.AddDays(1).AddHours(5), assetId);
        (await http.PostAsync($"transactions/{cancelled}/cancel", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var noDates = await CreateTransaction(http, "Rental", null, null, assetId);
        var other = CreateClientForTenant(Guid.NewGuid());
        await CreateTransaction(other, "Rental", March, March.AddHours(5), await CreateAsset(other));

        var items = await List(http);

        items.Select(t => t.Id).Should().BeEquivalentTo([withClient, cancelled, noDates]);
        items.Single(t => t.Id == withClient).ClientName.Should().Be("Mika Mikic");
        items.Single(t => t.Id == noDates).ClientName.Should().BeNull();
    }

    [Fact]
    public async Task List_filters_by_period_with_exclusive_to()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var april = March.AddMonths(1);
        var inPeriod = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId);
        await CreateTransaction(http, "Rental", april, april.AddHours(5), assetId);          // to is exclusive
        await CreateTransaction(http, "Rental", March.AddDays(-1), March.AddHours(1), assetId); // From before period
        await CreateTransaction(http, "Rental", null, null, assetId);                          // no From never matches

        (await List(http, $"&from={Utc(March)}&to={Utc(april)}")).Select(t => t.Id).Should().Equal(inPeriod);
        (await List(http, $"&from={Utc(March)}")).Should().HaveCount(2);
        (await List(http, $"&to={Utc(March)}")).Should().HaveCount(1);
    }

    [Theory]
    [InlineData("Pending", TransactionStatus.Pending)]
    [InlineData("inprogress", TransactionStatus.InProgress)]
    [InlineData("FINISHED", TransactionStatus.Finished)]
    [InlineData("canceled", TransactionStatus.Canceled)]
    public async Task List_filters_by_status(string status, TransactionStatus expected)
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var now = DateTime.UtcNow;
        await CreateTransaction(http, "Rental", now.AddDays(-2), now.AddDays(-1), assetId);    // finished
        await CreateTransaction(http, "Rental", now.AddHours(-1), now.AddHours(5), assetId);   // in progress
        await CreateTransaction(http, "Rental", now.AddDays(1), now.AddDays(2), assetId);      // pending
        var cancelled = await CreateTransaction(http, "Rental", now.AddDays(3), now.AddDays(4), assetId);
        (await http.PostAsync($"transactions/{cancelled}/cancel", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        await CreateTransaction(http, "Sale", now.AddDays(-1), null, assetId);                  // no status

        var items = await List(http, $"&status={status}");

        items.Should().ContainSingle().Which.Status.Should().Be(expected);
    }

    [Fact]
    public async Task List_filters_by_types_and_client()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var clientId = await CreateClient(http);
        var rental = await CreateTransaction(http, "Rental", March, March.AddHours(5), assetId, clientId);
        var sale = await CreateTransaction(http, "Sale", March, null, assetId);
        var production = await CreateTransaction(http, "Production", March, null, assetId);

        (await List(http, "&types=rental")).Select(t => t.Id).Should().Equal(rental);
        (await List(http, "&types=Rental&types=SALE")).Select(t => t.Id).Should().BeEquivalentTo([rental, sale]);
        (await List(http, $"&clientId={clientId}")).Select(t => t.Id).Should().Equal(rental);
        (await List(http, $"&clientId={clientId}&types=Sale")).Should().BeEmpty();
        (await List(http)).Select(t => t.Id).Should().Contain(production);
    }

    [Fact]
    public async Task List_filters_do_not_leak_another_tenants_transactions()
    {
        var other = CreateClientForTenant(Guid.NewGuid());
        var otherClient = await CreateClient(other);
        await CreateTransaction(other, "Rental", March, March.AddHours(5), await CreateAsset(other), otherClient);
        var http = CreateClientForTenant(Guid.NewGuid());

        (await List(http, $"&clientId={otherClient}")).Should().BeEmpty();
        (await List(http, $"&from={Utc(March)}&to={Utc(March.AddMonths(1))}&types=Rental&status=Finished")).Should().BeEmpty();
    }

    // Event 10:00Z-12:00Z. "+" is escaped as %2B, as Dio does for mobile's query parameters.
    [Theory]
    [InlineData("2026-03-01T11:30:00Z", "2026-03-01T12:00:00Z", true)]
    [InlineData("2026-03-01T13:30:00%2B02:00", "2026-03-01T14:00:00%2B02:00", true)]
    [InlineData("2026-03-01T12:30:00Z", "2026-03-01T13:00:00Z", false)]
    [InlineData("2026-03-01T13:30:00%2B01:00", "2026-03-01T14:00:00%2B01:00", false)]
    public async Task By_date_range_reads_z_and_offset_bounds_as_utc(string from, string to, bool expected)
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var id = await CreateTransaction(http, "Rental", March.AddHours(10), March.AddHours(12), await CreateAsset(http));

        var items = await http.GetFromJsonAsync<List<TransactionDto>>($"transactions/by-date-range?from={from}&to={to}", Json);

        items!.Any(t => t.Id == id).Should().Be(expected);
    }

    [Theory]
    [InlineData("&status=Upcoming")]
    [InlineData("&status=")]
    [InlineData("&types=")]
    [InlineData("&types=Event")]
    [InlineData("&types=Rental,Sale")]
    [InlineData("&from=2026-04-01T00:00:00Z&to=2026-03-01T00:00:00Z")]
    public async Task List_with_invalid_filter_returns_400(string query)
    {
        var response = await CreateClientForTenant(Guid.NewGuid()).GetAsync($"transactions?{query}");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
