using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using Identity.Application.UseCases.GetTenantById;
using Identity.Application.UseCases.Common;
using Identity.Application.UseCases.Login;
using Identity.Domain.Enums;
using Identity.IntegrationTests.Configuration;

namespace Identity.IntegrationTests.Http;

/// <summary>Tenant portal user management: TenantId always comes from the caller's JWT.</summary>
[Collection(ConfigurableBackendFactory.IntegrationCollection)]
public class UserEndpointTests(ConfigurableBackendFactory factory) : BaseIntegrationTestBase(factory)
{
    private const string MemberPassword = "member-pass-123";

    public static TheoryData<string, string> TenantAdminRoutes => new()
    {
        { "GET", "users" },
        { "POST", "users" },
        { "GET", $"users/{Guid.NewGuid()}" },
        { "POST", $"users/{Guid.NewGuid()}/deactivate" },
        { "POST", $"users/{Guid.NewGuid()}/activate" },
        { "PUT", $"users/{Guid.NewGuid()}/role" },
        { "PUT", "tenants/me" },
    };

    private static HttpRequestMessage Request(string method, string path) =>
        new(new HttpMethod(method), path) { Content = method == "GET" ? null : JsonContent.Create(new { }) };

    /// <summary>Logs in through POST /auth/login, so the token carries the real user id.</summary>
    private async Task<(HttpClient Client, LoginResult Tokens)> LoginAsync(string email, string password)
    {
        var response = await CreateAnonymousClient().PostAsJsonAsync("auth/login", new { email, password });
        response.EnsureSuccessStatusCode();
        var tokens = (await response.Content.ReadFromJsonAsync<LoginResult>(TenantApi.Json))!;

        var client = Factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return (client, tokens);
    }

    /// <summary>Registers a tenant and returns its owner's client.</summary>
    private async Task<(HttpClient Owner, Guid TenantId, Guid OwnerId)> TenantWithOwnerAsync(string slug = "acme", string ownerEmail = "owner@example.com")
    {
        var tenant = await TenantApi.RegisterAsync(CreateSuperAdminClient(), slug, ownerEmail);
        var (owner, _) = await LoginAsync(ownerEmail, TenantApi.OwnerPassword);
        return (owner, tenant.TenantId, tenant.OwnerId);
    }

    private static async Task<Guid> AddUserAsync(HttpClient caller, string email, string role)
    {
        var response = await caller.PostAsJsonAsync("users", TenantApi.AddUserBody(email, role));
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<Guid>();
    }

    [Theory]
    [MemberData(nameof(TenantAdminRoutes))]
    public async Task Member_gets_403_on_tenant_admin_routes(string method, string path)
    {
        var response = await CreateClientForTenant(Guid.NewGuid(), "Member").SendAsync(Request(method, path));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [MemberData(nameof(TenantAdminRoutes))]
    public async Task Super_admin_token_gets_403_on_tenant_admin_routes(string method, string path)
    {
        var response = await CreateSuperAdminClient().SendAsync(Request(method, path));

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Missing_token_gets_401()
    {
        var response = await CreateAnonymousClient().GetAsync("users");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Missing_token_gets_401_on_update_my_tenant()
    {
        var response = await CreateAnonymousClient().PutAsJsonAsync("tenants/me", UpdateMyTenantBody());

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Get_users_lists_only_the_callers_tenant()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        await AddUserAsync(owner, "member@example.com", "Member");
        var (other, _, _) = await TenantWithOwnerAsync("beta", "owner2@example.com");
        await AddUserAsync(other, "member2@example.com", "Member");

        var users = (await owner.GetFromJsonAsync<List<TenantUserDto>>("users", TenantApi.Json))!;

        users.Select(u => u.Email).Should().BeEquivalentTo(["owner@example.com", "member@example.com"]);
    }

    [Fact]
    public async Task Get_user_by_id_returns_user_of_own_tenant()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var memberId = await AddUserAsync(owner, "member@example.com", "Member");

        var dto = await owner.GetFromJsonAsync<TenantUserDto>($"users/{memberId}", TenantApi.Json);

        dto!.Email.Should().Be("member@example.com");
        dto.Role.Should().Be(UserRole.Member);
        dto.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Get_user_by_id_of_another_tenant_returns_404()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var (other, _, _) = await TenantWithOwnerAsync("beta", "owner2@example.com");
        var otherMemberId = await AddUserAsync(other, "member2@example.com", "Member");

        var response = await owner.GetAsync($"users/{otherMemberId}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Deactivate_blocks_login_and_refresh_and_activate_restores_login()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var memberId = await AddUserAsync(owner, "member@example.com", "Member");
        var (_, memberTokens) = await LoginAsync("member@example.com", MemberPassword);
        var anonymous = CreateAnonymousClient();
        var credentials = new { email = "member@example.com", password = MemberPassword };

        (await owner.PostAsync($"users/{memberId}/deactivate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await owner.GetFromJsonAsync<TenantUserDto>($"users/{memberId}", TenantApi.Json))!.IsActive.Should().BeFalse();
        (await anonymous.PostAsJsonAsync("auth/login", credentials)).StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await anonymous.PostAsJsonAsync("auth/refresh-token", new { token = memberTokens.RefreshToken })).StatusCode.Should().Be(HttpStatusCode.BadRequest);

        (await owner.PostAsync($"users/{memberId}/activate", null)).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await anonymous.PostAsJsonAsync("auth/login", credentials)).StatusCode.Should().Be(HttpStatusCode.OK);
        // Deactivation revoked the old refresh token, so it stays dead after reactivation.
        (await anonymous.PostAsJsonAsync("auth/refresh-token", new { token = memberTokens.RefreshToken })).StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Deactivate_self_returns_400()
    {
        var (owner, _, ownerId) = await TenantWithOwnerAsync();

        var response = await owner.PostAsync($"users/{ownerId}/deactivate", null);

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("deactivate")]
    [InlineData("activate")]
    public async Task Admin_deactivating_or_activating_an_owner_returns_403(string action)
    {
        var (owner, _, ownerId) = await TenantWithOwnerAsync();
        await AddUserAsync(owner, "admin@example.com", "Admin");
        var (admin, _) = await LoginAsync("admin@example.com", MemberPassword);

        var response = await admin.PostAsync($"users/{ownerId}/{action}", null);

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Theory]
    [InlineData("deactivate")]
    [InlineData("activate")]
    public async Task Deactivate_or_activate_user_of_another_tenant_returns_404(string action)
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var (other, _, _) = await TenantWithOwnerAsync("beta", "owner2@example.com");
        var otherMemberId = await AddUserAsync(other, "member2@example.com", "Member");

        var response = await owner.PostAsync($"users/{otherMemberId}/{action}", null);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Owner_changes_role()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var memberId = await AddUserAsync(owner, "member@example.com", "Member");

        var response = await owner.PutAsJsonAsync($"users/{memberId}/role", new { role = "Admin" });

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await owner.GetFromJsonAsync<TenantUserDto>($"users/{memberId}", TenantApi.Json))!.Role.Should().Be(UserRole.Admin);
    }

    [Fact]
    public async Task Admin_changing_role_returns_403()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var memberId = await AddUserAsync(owner, "member@example.com", "Member");
        await AddUserAsync(owner, "admin@example.com", "Admin");
        var (admin, _) = await LoginAsync("admin@example.com", MemberPassword);

        var response = await admin.PutAsJsonAsync($"users/{memberId}/role", new { role = "Admin" });

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task Demoted_owner_with_a_stale_owner_token_gets_403()
    {
        var (ownerA, _, ownerAId) = await TenantWithOwnerAsync();
        var ownerBId = await AddUserAsync(ownerA, "owner2@example.com", "Owner");
        var (staleOwnerB, _) = await LoginAsync("owner2@example.com", MemberPassword); // token says Owner

        (await ownerA.PutAsJsonAsync($"users/{ownerBId}/role", new { role = "Admin" })).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await staleOwnerB.PutAsJsonAsync($"users/{ownerAId}/role", new { role = "Member" })).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await staleOwnerB.PostAsync($"users/{ownerAId}/deactivate", null)).StatusCode.Should().Be(HttpStatusCode.Forbidden);

        var a = await ownerA.GetFromJsonAsync<TenantUserDto>($"users/{ownerAId}", TenantApi.Json);
        a!.Role.Should().Be(UserRole.Owner);
        a.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Changing_own_role_returns_400()
    {
        var (owner, _, ownerId) = await TenantWithOwnerAsync();

        var response = await owner.PutAsJsonAsync($"users/{ownerId}/role", new { role = "Member" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Change_role_with_invalid_role_returns_400()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var memberId = await AddUserAsync(owner, "member@example.com", "Member");

        var response = await owner.PutAsJsonAsync($"users/{memberId}/role", new { role = "King" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Change_role_of_user_of_another_tenant_returns_404()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var (other, _, _) = await TenantWithOwnerAsync("beta", "owner2@example.com");
        var otherMemberId = await AddUserAsync(other, "member2@example.com", "Member");

        var response = await owner.PutAsJsonAsync($"users/{otherMemberId}/role", new { role = "Admin" });

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Admin_adding_an_owner_returns_403_but_owner_can()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        await AddUserAsync(owner, "admin@example.com", "Admin");
        var (admin, _) = await LoginAsync("admin@example.com", MemberPassword);

        var byAdmin = await admin.PostAsJsonAsync("users", TenantApi.AddUserBody("owner2@example.com", "Owner"));
        byAdmin.StatusCode.Should().Be(HttpStatusCode.Forbidden);

        await AddUserAsync(owner, "owner2@example.com", "Owner");
    }

    [Fact]
    public async Task Get_my_tenant_returns_the_callers_tenant_for_any_tenant_user()
    {
        var (owner, tenantId, _) = await TenantWithOwnerAsync();
        await AddUserAsync(owner, "member@example.com", "Member");
        var (member, _) = await LoginAsync("member@example.com", MemberPassword);

        var dto = await member.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json);

        dto!.Id.Should().Be(tenantId);
        dto.Slug.Should().Be("acme");
        dto.Modules.Events.Should().BeTrue();
        dto.HasFirebaseConfig.Should().BeFalse();
    }

    private static object UpdateMyTenantBody(
        string name = "Acme Renamed", string primaryColor = "#112233", string? logoUrl = "https://example.com/logo.png", string currency = "RSD") => new
    {
        name,
        primaryColor,
        accentColor = "#445566",
        errorColor = "#778899",
        logoUrl,
        currency,
    };

    [Fact]
    public async Task Owner_updates_my_tenant_settings_only_for_own_tenant_and_leaves_modules_and_flags()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var (other, _, _) = await TenantWithOwnerAsync("beta", "owner2@example.com");
        var before = (await owner.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!;

        var response = await owner.PutAsJsonAsync("tenants/me", UpdateMyTenantBody());

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        var dto = (await owner.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!;
        dto.Name.Should().Be("Acme Renamed");
        dto.PrimaryColor.Should().Be("#112233");
        dto.AccentColor.Should().Be("#445566");
        dto.ErrorColor.Should().Be("#778899");
        dto.LogoUrl.Should().Be("https://example.com/logo.png");
        dto.Currency.Should().Be("RSD");
        dto.Modules.Should().Be(before.Modules);
        dto.FeatureFlags.Should().Be(before.FeatureFlags);
        dto.Slug.Should().Be("acme");
        dto.Type.Should().Be(before.Type);
        dto.IsActive.Should().BeTrue();

        var untouched = (await other.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!;
        untouched.Name.Should().Be("Acme Rental");
        untouched.PrimaryColor.Should().Be("#1A237E");
        untouched.Currency.Should().Be("EUR");
    }

    [Fact]
    public async Task Admin_updates_my_tenant_and_empty_logo_url_clears_it()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        await AddUserAsync(owner, "admin@example.com", "Admin");
        var (admin, _) = await LoginAsync("admin@example.com", MemberPassword);
        (await owner.PutAsJsonAsync("tenants/me", UpdateMyTenantBody())).StatusCode.Should().Be(HttpStatusCode.NoContent);

        var response = await admin.PutAsJsonAsync("tenants/me", UpdateMyTenantBody(name: "By Admin", logoUrl: ""));

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        var dto = (await admin.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!;
        dto.Name.Should().Be("By Admin");
        dto.LogoUrl.Should().BeNull();
    }

    [Fact]
    public async Task Demoted_admin_with_a_stale_admin_token_gets_403_on_update_my_tenant()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();
        var adminId = await AddUserAsync(owner, "admin@example.com", "Admin");
        var (staleAdmin, _) = await LoginAsync("admin@example.com", MemberPassword); // token says Admin

        (await owner.PutAsJsonAsync($"users/{adminId}/role", new { role = "Member" })).StatusCode.Should().Be(HttpStatusCode.NoContent);

        (await staleAdmin.PutAsJsonAsync("tenants/me", UpdateMyTenantBody())).StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await owner.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!.Name.Should().Be("Acme Rental");
    }

    [Theory]
    [InlineData("", "#112233", "https://example.com/logo.png", "RSD")]
    [InlineData("Acme", "red", "https://example.com/logo.png", "RSD")]
    [InlineData("Acme", "#112233", "logo.png", "RSD")]
    [InlineData("Acme", "#112233", "ftp://example.com/logo.png", "RSD")]
    [InlineData("Acme", "#112233", "https://example.com/logo.png", "rsd")]
    public async Task Update_my_tenant_with_invalid_body_returns_400(string name, string primaryColor, string logoUrl, string currency)
    {
        var (owner, _, _) = await TenantWithOwnerAsync();

        var response = await owner.PutAsJsonAsync("tenants/me", UpdateMyTenantBody(name, primaryColor, logoUrl, currency));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await owner.GetFromJsonAsync<TenantDetailDto>("tenants/me", TenantApi.Json))!.Name.Should().Be("Acme Rental");
    }

    [Fact]
    public async Task Update_my_tenant_with_too_long_name_returns_400()
    {
        var (owner, _, _) = await TenantWithOwnerAsync();

        var response = await owner.PutAsJsonAsync("tenants/me", UpdateMyTenantBody(name: new string('a', 201)));

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }
}
