using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using Business.IntegrationTests.Configuration;
using Business.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Business.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class StatisticsEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    private static readonly DateTime From = new(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime To = new(2026, 4, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    private static string Period(DateTime from, DateTime to) =>
        $"from={Uri.EscapeDataString(from.ToString("O"))}&to={Uri.EscapeDataString(to.ToString("O"))}";

    private static async Task<Guid> CreateAsset(HttpClient http, string name = "Stolica", Guid? categoryId = null)
    {
        var response = await http.PostAsJsonAsync("assets", new
        {
            name, categoryId, description = (string?)null,
            salePrice = (decimal?)null, rentalPrice = 10m, stockCount = 1000, imgUrl = (string?)null,
        });
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    private static Task<Guid> CreateEvent(HttpClient http, Guid assetId, DateTime? from, int quantity, decimal price, params object[] costs) =>
        CreateTransaction(http, "Rental", assetId, from, quantity, price, costs);

    private static async Task<Guid> CreateTransaction(
        HttpClient http, string type, Guid assetId, DateTime? from, int quantity, decimal price, object[] costs, Guid? clientId = null, string title = "Proslava")
    {
        var response = await http.PostAsJsonAsync("transactions", new
        {
            type,
            title,
            description = (string?)null,
            from,
            to = from?.AddHours(5),
            locationAddress = (string?)null, locationLatitude = (double?)null, locationLongitude = (double?)null,
            clientId,
            assets = new[] { new { assetId, quantity, price } },
            costs,
        });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    [Fact]
    public async Task Summary_applies_period_bounds_cancellation_and_cost_rules()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);

        // In period: assets 2 × 100 = 200, included cost 30, not-included cost 20 -> revenue 230, costs 50, net 180.
        await CreateEvent(http, assetId, From, 2, 100m,
            new { title = "Dostava", cost = 30m, isIncludedInTotalCost = true },
            new { title = "Gorivo", cost = 20m, isIncludedInTotalCost = false });
        var cancelled = await CreateEvent(http, assetId, From.AddDays(1), 1, 500m);
        (await http.PostAsync($"transactions/{cancelled}/cancel", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        await CreateEvent(http, assetId, To, 1, 1000m);              // to is exclusive
        await CreateEvent(http, assetId, null, 1, 1000m);            // no From -> never counted
        await CreateEvent(http, assetId, From.AddDays(-3), 1, 70m);  // previous period

        var summary = await http.GetFromJsonAsync<EventsSummaryDto>($"statistics/events/summary?{Period(From, To)}");

        summary!.Revenue.Should().Be(230m);
        summary.Costs.Should().Be(50m);
        summary.Net.Should().Be(180m);
        summary.EventCount.Should().Be(1);
        summary.CancelledCount.Should().Be(1);
        summary.AssetsValue.Should().Be(200m);
        summary.IncludedCosts.Should().Be(30m);
        summary.NotIncludedCosts.Should().Be(20m);
        summary.Finished.Should().BeEquivalentTo(new { EventCount = 1, Revenue = 230m, Net = 180m }); // March 2026 is over
        summary.Previous.Revenue.Should().Be(70m);
        summary.Previous.EventCount.Should().Be(1);
        summary.Previous.AssetsValue.Should().Be(70m);
        summary.Previous.Finished.EventCount.Should().Be(1);
    }

    [Fact]
    public async Task Summary_finished_leaves_out_transactions_that_are_not_over()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var now = DateTime.UtcNow;
        await CreateEvent(http, assetId, now.AddDays(-2), 1, 100m);  // finished
        await CreateEvent(http, assetId, now.AddHours(-1), 1, 200m); // in progress (To = From + 5h)
        await CreateEvent(http, assetId, now.AddDays(2), 1, 400m);   // pending

        var summary = await http.GetFromJsonAsync<EventsSummaryDto>($"statistics/events/summary?{Period(now.AddDays(-7), now.AddDays(7))}");

        summary!.EventCount.Should().Be(3);
        summary.Revenue.Should().Be(700m);
        summary.Finished.Should().BeEquivalentTo(new { EventCount = 1, Revenue = 100m, Net = 100m });
    }

    [Fact]
    public async Task Types_filter_applies_to_every_endpoint()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        await CreateEvent(http, assetId, From, 1, 100m);
        await CreateTransaction(http, "Sale", assetId, From.AddDays(2), 1, 1000m, []);
        const string series = "groupBy=month&timeZone=Europe%2FBelgrade";

        async Task<(decimal Summary, decimal Series, decimal Assets, int Transactions)> Revenue(string types) =>
        (
            (await http.GetFromJsonAsync<EventsSummaryDto>($"statistics/events/summary?{Period(From, To)}{types}"))!.Revenue,
            (await http.GetFromJsonAsync<List<EventsTimeseriesBucketDto>>($"statistics/events/timeseries?{Period(From, To)}&{series}{types}"))!.Sum(b => b.Revenue),
            (await http.GetFromJsonAsync<AssetsStatisticsDto>($"statistics/assets?{Period(From, To)}{types}"))!.Assets.Sum(a => a.Revenue),
            (await http.GetFromJsonAsync<TransactionsStatisticsDto>($"statistics/transactions?{Period(From, To)}{types}", Json))!.Items.Count
        );

        (await Revenue("")).Should().Be((1100m, 1100m, 1100m, 2));                  // Sale counts without types
        (await Revenue("&types=Rental")).Should().Be((100m, 100m, 100m, 1));        // ...and not with types=Rental
        (await Revenue("&types=rental&types=SALE")).Should().Be((1100m, 1100m, 1100m, 2));
    }

    [Fact]
    public async Task Transactions_return_status_client_costs_and_money_sorted_by_from_descending()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        var client = await http.PostAsJsonAsync("clients", new
        {
            name = "Pera Peric", phoneNumber = "+381601234567", email = "pera@example.com",
            locationAddress = (string?)null, locationLatitude = (double?)null, locationLongitude = (double?)null, description = (string?)null,
        });
        client.StatusCode.Should().Be(HttpStatusCode.Created);
        var clientId = await client.Content.ReadFromJsonAsync<Guid>();
        var now = DateTime.UtcNow;

        var finished = await CreateTransaction(http, "Rental", assetId, now.AddDays(-3), 2, 100m,
        [
            new { title = "Dostava", cost = 30m, isIncludedInTotalCost = true },
            new { title = "Gorivo", cost = 20m, isIncludedInTotalCost = false },
        ], clientId, "Rodjendan");
        var cancelled = await CreateEvent(http, assetId, now.AddDays(-2), 1, 50m);
        (await http.PostAsync($"transactions/{cancelled}/cancel", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var inProgress = await CreateEvent(http, assetId, now.AddHours(-1), 1, 10m);
        var pending = await CreateEvent(http, assetId, now.AddDays(1), 1, 10m);
        await CreateEvent(http, assetId, null, 1, 10m); // no From -> never listed

        var result = await http.GetFromJsonAsync<TransactionsStatisticsDto>(
            $"statistics/transactions?{Period(now.AddDays(-7), now.AddDays(7))}", Json);

        result!.Items.Select(i => i.Id).Should().Equal(pending, inProgress, cancelled, finished);
        result.Items.Select(i => i.Status).Should().Equal(
            TransactionStatus.Pending, TransactionStatus.InProgress, TransactionStatus.Canceled, TransactionStatus.Finished);
        var item = result.Items[3];
        item.Should().BeEquivalentTo(new
        {
            Title = "Rodjendan", Type = TransactionType.Rental, ClientId = (Guid?)clientId, ClientName = "Pera Peric",
            AssetsValue = 200m, Revenue = 230m, CostsTotal = 50m, Net = 180m,
        });
        item.Costs.Should().BeEquivalentTo(new[]
        {
            new { Title = "Dostava", Cost = 30m, IsIncludedInTotalCost = true },
            new { Title = "Gorivo", Cost = 20m, IsIncludedInTotalCost = false },
        });
        item.From.Kind.Should().Be(DateTimeKind.Utc);
        item.To.Should().BeCloseTo(now.AddDays(-3).AddHours(5), TimeSpan.FromMilliseconds(1));
        result.Items[0].ClientId.Should().BeNull();
        result.Items[0].ClientName.Should().BeNull();
        result.Items[0].Costs.Should().BeEmpty();
    }

    [Fact]
    public async Task Transactions_do_not_show_another_tenants_transactions_or_client()
    {
        var owner = CreateClientForTenant(Guid.NewGuid());
        var ownerAsset = await CreateAsset(owner);
        var ownerClient = await (await owner.PostAsJsonAsync("clients", new
        {
            name = "Tudji Klijent", phoneNumber = "+381601234568", email = "tudji@example.com",
            locationAddress = (string?)null, locationLatitude = (double?)null, locationLongitude = (double?)null, description = (string?)null,
        })).Content.ReadFromJsonAsync<Guid>();
        await CreateTransaction(owner, "Rental", ownerAsset, From, 1, 100m, [], ownerClient);
        var other = CreateClientForTenant(Guid.NewGuid());
        var otherAsset = await CreateAsset(other, "Sto");
        // A transaction of the other tenant that points at the owner's client id must not reveal its name.
        // The API rejects another tenant's ClientId, so the row is pointed at it directly in the database.
        var otherTransaction = await CreateTransaction(other, "Rental", otherAsset, From.AddDays(1), 1, 25m, []);
        await using (var scope = Factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<BusinessDbContext>();
            var row = await db.Transactions.SingleAsync(t => t.Id == otherTransaction);
            row.Update(row.Title, row.Description, row.From, row.To, row.Location, ownerClient);
            await db.SaveChangesAsync();
        }

        var result = await other.GetFromJsonAsync<TransactionsStatisticsDto>($"statistics/transactions?{Period(From, To)}", Json);

        var item = result!.Items.Should().ContainSingle().Subject;
        item.Id.Should().Be(otherTransaction);
        item.ClientId.Should().Be(ownerClient);
        item.ClientName.Should().BeNull();
    }

    [Fact]
    public async Task Another_tenant_does_not_see_the_statistics()
    {
        var owner = CreateClientForTenant(Guid.NewGuid());
        var ownerAsset = await CreateAsset(owner);
        await CreateEvent(owner, ownerAsset, From, 1, 100m);
        await CreateEvent(owner, ownerAsset, From.AddDays(1), 1, 100m);
        var other = CreateClientForTenant(Guid.NewGuid());
        var otherAsset = await CreateAsset(other, "Sto");
        await CreateEvent(other, otherAsset, From.AddDays(2), 4, 25m);

        var summary = await other.GetFromJsonAsync<EventsSummaryDto>($"statistics/events/summary?{Period(From, To)}");
        var assets = await other.GetFromJsonAsync<AssetsStatisticsDto>($"statistics/assets?{Period(From, To)}");
        var series = await other.GetFromJsonAsync<List<EventsTimeseriesBucketDto>>(
            $"statistics/events/timeseries?{Period(From, To)}&groupBy=month&timeZone=Europe%2FBelgrade");

        summary!.EventCount.Should().Be(1);
        summary.Revenue.Should().Be(100m);
        assets!.Assets.Should().ContainSingle(a => a.AssetId == otherAsset && a.Revenue == 100m);
        series!.Sum(b => b.EventCount).Should().Be(1);
    }

    [Fact]
    public async Task Timeseries_returns_utc_bucket_starts_in_the_requested_zone()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        await CreateEvent(http, await CreateAsset(http), From.AddDays(2), 1, 100m);
        var from = new DateTime(2026, 2, 28, 23, 0, 0, DateTimeKind.Utc); // 1 Mar 00:00 Belgrade
        var to = new DateTime(2026, 3, 31, 22, 0, 0, DateTimeKind.Utc);   // 1 Apr 00:00 Belgrade (CEST)

        var series = (await http.GetFromJsonAsync<List<EventsTimeseriesBucketDto>>(
            $"statistics/events/timeseries?{Period(from, to)}&groupBy=month&timeZone=Europe%2FBelgrade"))!;

        series.Should().ContainSingle();
        series[0].PeriodStart.Should().Be(from);
        series[0].Revenue.Should().Be(100m);
    }

    [Fact]
    public async Task Assets_include_soft_deleted_assets_with_turnover()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http, "Stara stolica");
        await CreateEvent(http, assetId, From, 3, 10m);
        await CreateEvent(http, assetId, From.AddDays(1), 2, 10m);
        (await http.DeleteAsync($"assets/{assetId}")).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var stats = await http.GetFromJsonAsync<AssetsStatisticsDto>($"statistics/assets?{Period(From, To)}");

        stats!.Assets.Should().ContainSingle();
        stats.Assets[0].Should().BeEquivalentTo(new { AssetId = assetId, Name = "Stara stolica", EventCount = 2, Quantity = 5, Revenue = 50m });
        stats.Categories.Should().ContainSingle(c => c.CategoryId == null && c.Revenue == 50m);
    }

    [Fact]
    public async Task Assets_are_grouped_by_category_with_an_uncategorized_group()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var category = await http.PostAsJsonAsync("categories", new { name = "Namestaj", imgUrl = (string?)null });
        category.StatusCode.Should().Be(HttpStatusCode.Created);
        var categoryId = await category.Content.ReadFromJsonAsync<Guid>();
        var chair = await CreateAsset(http, "Stolica", categoryId);
        var light = await CreateAsset(http, "Svetlo");
        await CreateEvent(http, chair, From, 10, 5m);
        await CreateEvent(http, light, From.AddDays(1), 2, 100m);

        var stats = await http.GetFromJsonAsync<AssetsStatisticsDto>($"statistics/assets?{Period(From, To)}");

        stats!.Assets.Select(a => a.AssetId).Should().Equal(light, chair);
        stats.Assets[1].Should().BeEquivalentTo(new { CategoryId = (Guid?)categoryId, CategoryName = "Namestaj", Revenue = 50m });
        stats.Categories.Should().BeEquivalentTo(new[]
        {
            new { CategoryId = (Guid?)null, CategoryName = (string?)null, Revenue = 200m, Quantity = 2 },
            new { CategoryId = (Guid?)categoryId, CategoryName = (string?)"Namestaj", Revenue = 50m, Quantity = 10 },
        }, o => o.WithStrictOrdering());
    }

    [Fact]
    public async Task Types_are_empty_for_a_new_tenant()
    {
        var types = await CreateClientForTenant(Guid.NewGuid()).GetFromJsonAsync<List<string>>("statistics/types");

        types.Should().BeEmpty();
    }

    [Fact]
    public async Task Types_list_distinct_non_cancelled_types_sorted_by_enum_value()
    {
        var http = CreateClientForTenant(Guid.NewGuid());
        var assetId = await CreateAsset(http);
        await CreateTransaction(http, "Sale", assetId, From, 1, 10m, []);
        await CreateEvent(http, assetId, From.AddYears(-3), 1, 10m);
        await CreateEvent(http, assetId, From.AddDays(1), 1, 10m);

        (await http.GetFromJsonAsync<List<string>>("statistics/types")).Should().Equal("Rental", "Sale");
    }

    [Fact]
    public async Task Types_leave_out_cancelled_transactions_and_another_tenants_types()
    {
        var owner = CreateClientForTenant(Guid.NewGuid());
        var ownerAsset = await CreateAsset(owner);
        await CreateEvent(owner, ownerAsset, From, 1, 10m);
        await CreateTransaction(owner, "Consumption", ownerAsset, null, 1, 10m, []);
        var sale = await CreateTransaction(owner, "Sale", ownerAsset, From, 1, 10m, []);
        (await owner.PostAsync($"transactions/{sale}/cancel", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        var other = CreateClientForTenant(Guid.NewGuid());
        await CreateTransaction(other, "Sale", await CreateAsset(other, "Sto"), From, 1, 10m, []);

        (await owner.GetFromJsonAsync<List<string>>("statistics/types")).Should().Equal("Rental");
        (await other.GetFromJsonAsync<List<string>>("statistics/types")).Should().Equal("Sale");
    }

    [Theory]
    [InlineData("statistics/events/summary?from=2026-03-01T00:00:00Z&to=2026-03-01T00:00:00Z")]
    [InlineData("statistics/events/summary?to=2026-03-01T00:00:00Z")]
    [InlineData("statistics/events/timeseries?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&timeZone=Europe%2FBelgrade")]
    [InlineData("statistics/events/summary?from=1999-12-01T00:00:00Z&to=2000-01-02T00:00:00Z")]
    [InlineData("statistics/assets?from=2020-01-01T00:00:00Z&to=2026-03-01T00:00:00Z")]
    [InlineData("statistics/events/timeseries?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&groupBy=day&timeZone=Not%2FAZone")]
    [InlineData("statistics/transactions?from=2026-03-01T00:00:00Z&to=2026-03-01T00:00:00Z")]
    [InlineData("statistics/events/summary?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&types=Rental&types=Event")]
    [InlineData("statistics/events/timeseries?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&groupBy=day&timeZone=Europe%2FBelgrade&types=Event")]
    [InlineData("statistics/assets?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&types=Event")]
    [InlineData("statistics/transactions?from=2026-03-01T00:00:00Z&to=2026-04-01T00:00:00Z&types=Event")]
    public async Task Invalid_query_returns_400(string url)
    {
        var response = await CreateClientForTenant(Guid.NewGuid()).GetAsync(url);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Missing_token_returns_401()
    {
        var response = await CreateAnonymousClient().GetAsync($"statistics/events/summary?{Period(From, To)}");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Types_without_token_return_401()
    {
        var response = await CreateAnonymousClient().GetAsync("statistics/types");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
