namespace Identity.Application.UseCases.SuperAdminLogin;

/// <summary>
/// The single platform-owner account, bound from the "SuperAdmin" config section. It is not a
/// User row — User.TenantId is required, and the super admin belongs to no tenant.
/// PasswordHash is a BCrypt hash (see README for how to generate one).
/// </summary>
public sealed class SuperAdminOptions
{
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;

    /// <summary>Super-admin access token lifetime. There is no refresh token, so this is the session length.</summary>
    public int TokenExpiryMinutes { get; set; } = 480;
}
