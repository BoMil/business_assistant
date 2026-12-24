using System.Net;
using System.Net.Http.Json;
using Identity.Application.UseCases.GetTenantById;
using Identity.Application.UseCases.GetTenants;
using Identity.Application.UseCases.Common;
using Identity.Domain.Enums;
using Identity.IntegrationTests.Configuration;

namespace Identity.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class TenantEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    public static TheoryData<string, string> SuperAdminRoutes => new()
    {
        { "POST", "tenants/register" },
        { "GET", "tenants" },
        { "GET", $"tenants/{Guid.NewGuid()}" },
        { "PUT", $"tenants/{Guid.NewGuid()}" },
        { "POST", $"tenants/{Guid.NewGuid()}/deactivate" },
        { "POST", $"tenants/{Guid.NewGuid()}/activate" },
        { "GET", $"tenants/{Guid.NewGuid()}/users" },
        { "POST", $"tenants/{Guid.NewGuid()}/users" },
        { "PUT", "tenants/acme/firebase-config" },
    };

    private static HttpRequestMessage Request(string method, string path) =>
        new(new HttpMethod(method), path) { Content = method == "GET" ? null : JsonContent.Create(new { }) };

    [Theory]
    [MemberData(nameof(SuperAdminRoutes))]
    public async Task Tenant_owner_gets_403_on_super_admin_routes(string method, string path)
    {
        var response = await CreateClientForTenant(Guid.NewGuid(), "Owner").SendAsync(Request(method, path));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [MemberData(nameof(SuperAdminRoutes))]
    public async Task Missing_token_gets_401_on_super_admin_routes(string method, string path)
    {
        var response = await CreateAnonymousClient().SendAsync(Request(method, path));

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Get_tenants_lists_tenants_with_active_user_count()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);
        await TenantApi.RegisterAsync(http, "beta", "owner2@example.com");
        (await http.PostAsJsonAsync($"tenants/{acme.TenantId}/users", TenantApi.AddUserBody())).EnsureSuccessStatusCode();

        var tenants = await http.GetFromJsonAsync<List<TenantSummaryDto>>("tenants", TenantApi.Json);

        tenants.Should().HaveCount(2);
        var dto = tenants!.Single(t => t.Id == acme.TenantId);
        dto.Slug.Should().Be("acme");
        dto.Type.Should().Be(TenantType.Rental);
        dto.IsActive.Should().BeTrue();
        dto.UserCount.Should().Be(2);
    }

    [Fact]
    public async Task Get_tenant_by_id_returns_detail_without_firebase_values()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var dto = await http.GetFromJsonAsync<TenantDetailDto>($"tenants/{acme.TenantId}", TenantApi.Json);

        dto!.Name.Should().Be("Acme Rental");
        dto.AccentColor.Should().Be("#00BCD4");
        dto.Modules.Events.Should().BeTrue();
        dto.FeatureFlags.Language.Should().BeTrue();
        dto.HasFirebaseConfig.Should().BeFalse();
        dto.UserCount.Should().Be(1);
    }

    [Fact]
    public async Task Get_unknown_tenant_returns_404()
    {
        var response = await CreateSuperAdminClient().GetAsync($"tenants/{Guid.NewGuid()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Update_changes_settings_but_not_slug_or_type()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PutAsJsonAsync($"tenants/{acme.TenantId}", TenantApi.UpdateBody());
        response.StatusCode.Should().Be(HttpStatusCode.NoContent);

        var dto = await http.GetFromJsonAsync<TenantDetailDto>($"tenants/{acme.TenantId}", TenantApi.Json);
        dto!.Name.Should().Be("Acme Renamed");
        dto.PrimaryColor.Should().Be("#112233");
        dto.LogoUrl.Should().Be("https://example.com/logo.png");
        dto.Currency.Should().Be("RSD");
        dto.Modules.Events.Should().BeFalse();
        dto.FeatureFlags.ThemeChange.Should().BeFalse();
        dto.Slug.Should().Be("acme");
        dto.Type.Should().Be(TenantType.Rental);
    }

    [Fact]
    public async Task Update_with_invalid_color_returns_400()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PutAsJsonAsync($"tenants/{acme.TenantId}", TenantApi.UpdateBody(primaryColor: "red"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Update_with_name_longer_than_200_returns_400()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PutAsJsonAsync($"tenants/{acme.TenantId}", TenantApi.UpdateBody(name: new string('a', 201)));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Update_with_javascript_logo_url_returns_400()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PutAsJsonAsync($"tenants/{acme.TenantId}", TenantApi.UpdateBody(logoUrl: "javascript:alert(1)"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Update_unknown_tenant_returns_404()
    {
        var response = await CreateSuperAdminClient().PutAsJsonAsync($"tenants/{Guid.NewGuid()}", TenantApi.UpdateBody());

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Deactivate_then_activate_toggles_is_active()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        (await http.PostAsync($"tenants/{acme.TenantId}/deactivate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await http.GetFromJsonAsync<TenantDetailDto>($"tenants/{acme.TenantId}", TenantApi.Json))!.IsActive.Should().BeFalse();

        (await http.PostAsync($"tenants/{acme.TenantId}/activate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await http.GetFromJsonAsync<TenantDetailDto>($"tenants/{acme.TenantId}", TenantApi.Json))!.IsActive.Should().BeTrue();
    }

    [Theory]
    [InlineData("deactivate")]
    [InlineData("activate")]
    public async Task Deactivate_or_activate_unknown_tenant_returns_404(string action)
    {
        var response = await CreateSuperAdminClient().PostAsync($"tenants/{Guid.NewGuid()}/{action}", null);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Add_user_then_list_users_returns_both_users_of_that_tenant_only()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);
        await TenantApi.RegisterAsync(http, "beta", "owner2@example.com");

        var create = await http.PostAsJsonAsync($"tenants/{acme.TenantId}/users", TenantApi.AddUserBody());
        create.StatusCode.Should().Be(HttpStatusCode.Created);
        var userId = await create.Content.ReadFromJsonAsync<Guid>();

        var users = (await http.GetFromJsonAsync<List<TenantUserDto>>($"tenants/{acme.TenantId}/users", TenantApi.Json))!;

        users.Should().HaveCount(2);
        users.Select(u => u.Email).Should().BeEquivalentTo(["owner@example.com", "member@example.com"]);
        var added = users.Single(u => u.Id == userId);
        added.Role.Should().Be(UserRole.Admin);
        added.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Add_user_with_invalid_email_returns_400()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PostAsJsonAsync($"tenants/{acme.TenantId}/users", TenantApi.AddUserBody(email: "not-an-email"));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Add_user_to_unknown_tenant_returns_404()
    {
        var response = await CreateSuperAdminClient().PostAsJsonAsync($"tenants/{Guid.NewGuid()}/users", TenantApi.AddUserBody());

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task List_users_of_unknown_tenant_returns_404()
    {
        var response = await CreateSuperAdminClient().GetAsync($"tenants/{Guid.NewGuid()}/users");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Set_firebase_config_returns_204_and_marks_tenant_configured()
    {
        var http = CreateSuperAdminClient();
        var acme = await TenantApi.RegisterAsync(http);

        var response = await http.PutAsJsonAsync("tenants/acme/firebase-config", TenantApi.FirebaseConfigBody());

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await http.GetFromJsonAsync<TenantDetailDto>($"tenants/{acme.TenantId}", TenantApi.Json))!.HasFirebaseConfig.Should().BeTrue();
    }

    [Fact]
    public async Task Set_firebase_config_for_unknown_slug_returns_404()
    {
        var response = await CreateSuperAdminClient().PutAsJsonAsync("tenants/unknown/firebase-config", TenantApi.FirebaseConfigBody());

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Register_with_invalid_body_returns_400()
    {
        var response = await CreateSuperAdminClient().PostAsJsonAsync("tenants/register", TenantApi.RegisterBody(slug: ""));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Register_with_tenant_name_longer_than_200_returns_400()
    {
        var response = await CreateSuperAdminClient().PostAsJsonAsync("tenants/register", TenantApi.RegisterBody(tenantName: new string('a', 201)));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
