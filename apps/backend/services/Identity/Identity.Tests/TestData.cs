using Identity.Domain.Entities;
using Identity.Domain.Enums;

namespace Identity.Tests;

internal static class TestData
{
    public static Tenant Tenant() => Identity.Domain.Entities.Tenant.Create("Acme Rental", "acme", "#1A237E", "#00BCD4", "#EB2E25", TenantType.Rental, "EUR");

    /// <summary>User.Tenant has a private setter that only EF fills; handlers that read it need it set.</summary>
    public static User UserOf(Tenant tenant, string passwordHash = "hash")
    {
        var user = User.Create("Pera", "Peric", "pera@example.com", "+381600000001", passwordHash, tenant.Id, UserRole.Owner);
        typeof(User).GetProperty(nameof(User.Tenant))!.SetValue(user, tenant);
        return user;
    }
}
