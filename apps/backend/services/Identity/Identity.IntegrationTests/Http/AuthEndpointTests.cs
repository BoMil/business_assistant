using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Identity.Application.UseCases.Login;
using Identity.Application.UseCases.SuperAdminLogin;
using Identity.IntegrationTests.Configuration;

namespace Identity.IntegrationTests.Http;

[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class AuthEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    [Fact]
    public async Task Super_admin_login_returns_a_token_that_passes_the_SuperAdmin_policy()
    {
        var response = await CreateAnonymousClient().PostAsJsonAsync("auth/super-admin/login",
            new { email = ConfigurableBackendFactory.SuperAdminEmail, password = ConfigurableBackendFactory.SuperAdminPassword });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        var result = await response.Content.ReadFromJsonAsync<SuperAdminLoginResult>(TenantApi.Json);
        result!.AccessToken.Should().NotBeNullOrEmpty();

        var http = CreateAnonymousClient();
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", result.AccessToken);
        (await http.GetAsync("tenants")).StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Theory]
    [InlineData(ConfigurableBackendFactory.SuperAdminEmail, "wrong-password")]
    [InlineData("someone@example.com", ConfigurableBackendFactory.SuperAdminPassword)]
    public async Task Super_admin_login_with_wrong_credentials_returns_400(string email, string password)
    {
        var response = await CreateAnonymousClient().PostAsJsonAsync("auth/super-admin/login", new { email, password });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Super_admin_login_with_invalid_body_returns_400()
    {
        var response = await CreateAnonymousClient().PostAsJsonAsync("auth/super-admin/login", new { email = "not-an-email", password = "" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Login_and_refresh_are_rejected_after_the_tenant_is_deactivated()
    {
        var superAdmin = CreateSuperAdminClient();
        var tenant = await TenantApi.RegisterAsync(superAdmin);
        var anonymous = CreateAnonymousClient();
        var credentials = new { email = "owner@example.com", password = TenantApi.OwnerPassword };

        var login = await anonymous.PostAsJsonAsync("auth/login", credentials);
        login.StatusCode.Should().Be(HttpStatusCode.OK);
        var tokens = await login.Content.ReadFromJsonAsync<LoginResult>(TenantApi.Json);

        (await superAdmin.PostAsync($"tenants/{tenant.TenantId}/deactivate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await anonymous.PostAsJsonAsync("auth/login", credentials)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await anonymous.PostAsJsonAsync("auth/refresh-token", new { token = tokens!.RefreshToken })).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        (await superAdmin.PostAsync($"tenants/{tenant.TenantId}/activate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await anonymous.PostAsJsonAsync("auth/login", credentials)).StatusCode.Should().Be(HttpStatusCode.OK);
    }
}
