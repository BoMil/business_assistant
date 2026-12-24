using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Identity.Application.UseCases.RegisterTenant;

namespace Identity.IntegrationTests.Http;

/// <summary>Shared request bodies and JSON options for the Identity HTTP tests.</summary>
internal static class TenantApi
{
    // Identity.API serializes enums as names (JsonStringEnumConverter), so reading responses needs the same.
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    public const string OwnerPassword = "owner-pass-123";

    public static object RegisterBody(string slug = "acme", string ownerEmail = "owner@example.com", string tenantName = "Acme Rental") => new
    {
        tenantName,
        slug,
        primaryColor = "#1A237E",
        accentColor = "#00BCD4",
        errorColor = "#EB2E25",
        type = "Rental",
        ownerFirstName = "Pera",
        ownerLastName = "Peric",
        ownerEmail,
        ownerPhoneNumber = "+381600000001",
        ownerPassword = OwnerPassword,
        currency = "EUR",
    };

    public static object UpdateBody(string primaryColor = "#112233", string name = "Acme Renamed", string logoUrl = "https://example.com/logo.png") => new
    {
        name,
        primaryColor,
        accentColor = "#445566",
        errorColor = "#778899",
        logoUrl,
        currency = "RSD",
        modules = new { events = false, inventory = true, clients = false },
        featureFlags = new { themeChange = false, language = true },
    };

    public static object AddUserBody(string email = "member@example.com", string role = "Admin") => new
    {
        firstName = "Mika",
        lastName = "Mikic",
        email,
        phoneNumber = "+381600000002",
        password = "member-pass-123",
        role,
    };

    public static object FirebaseConfigBody() => new
    {
        androidApiKey = "test-android-api-key",
        androidAppId = "1:000000000000:android:0000000000000000",
        projectId = "test-project",
        messagingSenderId = "000000000000",
        storageBucket = "test-project.appspot.com",
        serviceAccountJson = "{\"type\":\"service_account\"}",
    };

    public static async Task<RegisterTenantResult> RegisterAsync(HttpClient superAdmin, string slug = "acme", string ownerEmail = "owner@example.com")
    {
        var response = await superAdmin.PostAsJsonAsync("tenants/register", RegisterBody(slug, ownerEmail));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<RegisterTenantResult>(Json))!;
    }
}
