using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Identity.IntegrationTests.Configuration;

/// <summary>
/// Signs tokens with the same claims as Identity's JwtProvider, with a test-only secret that
/// <see cref="ConfigurableBackendFactory"/> also feeds to Identity.API.
/// </summary>
internal static class TestJwt
{
    public const string Secret = "integration-test-secret-key-minimum-32-characters-long";
    public const string Issuer = "identity-api";
    public const string Audience = "business-assistant-clients";

    /// <summary>A tenant user's token (GenerateAccessToken).</summary>
    public static string Create(Guid tenantId, Guid userId, string role) =>
        Write(
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, "user@example.com"),
            new Claim("role", role),
            new Claim("tenantId", tenantId.ToString()));

    /// <summary>The super admin's token (GenerateSuperAdminAccessToken) — no tenantId.</summary>
    public static string CreateSuperAdmin() =>
        Write(
            new Claim(JwtRegisteredClaimNames.Sub, Guid.Empty.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, ConfigurableBackendFactory.SuperAdminEmail),
            new Claim("role", "SuperAdmin"));

    private static string Write(params Claim[] claims)
    {
        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Secret)), SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(Issuer, Audience, claims, expires: DateTime.UtcNow.AddHours(1), signingCredentials: credentials);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
