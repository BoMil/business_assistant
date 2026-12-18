using System.Net;
using System.Net.Http.Json;
using Business.Application.UseCases.Common;
using Business.IntegrationTests.Configuration;
using MassTransit.Testing;
using Microsoft.Extensions.DependencyInjection;
using Shared.Queues.IntegrationEvents;

namespace Business.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class ClientEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    private static object NewClientBody(string email = "pera@example.com") => new
    {
        name = "Pera Peric",
        phoneNumber = "+381601234567",
        email,
        locationAddress = (string?)null,
        locationLatitude = (double?)null,
        locationLongitude = (double?)null,
        description = (string?)null,
    };

    [Fact]
    public async Task Create_then_get_returns_the_client()
    {
        var http = CreateClientForTenant(Guid.NewGuid());

        var create = await http.PostAsJsonAsync("clients", NewClientBody());
        create.StatusCode.Should().Be(HttpStatusCode.Created);
        var id = await create.Content.ReadFromJsonAsync<Guid>();

        var client = await http.GetFromJsonAsync<ClientDto>($"clients/{id}");
        client!.Name.Should().Be("Pera Peric");

        var harness = Factory.Services.GetRequiredService<ITestHarness>();
        (await harness.Published.Any<TenantNotificationRequested>(x => x.Context.Message.EntityId == id)).Should().BeTrue();
    }

    [Fact]
    public async Task Another_tenant_cannot_see_the_client()
    {
        var create = await CreateClientForTenant(Guid.NewGuid()).PostAsJsonAsync("clients", NewClientBody());
        var id = await create.Content.ReadFromJsonAsync<Guid>();

        var response = await CreateClientForTenant(Guid.NewGuid()).GetAsync($"clients/{id}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Invalid_email_returns_400()
    {
        var response = await CreateClientForTenant(Guid.NewGuid()).PostAsJsonAsync("clients", NewClientBody(email: "not-an-email"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Missing_token_returns_401()
    {
        var response = await CreateAnonymousClient().GetAsync($"clients/{Guid.NewGuid()}");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }
}
