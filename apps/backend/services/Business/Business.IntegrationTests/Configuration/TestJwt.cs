using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Business.IntegrationTests.Configuration;

/// <summary>
/// Signs tokens the way Identity's JwtProvider does ("sub" + "tenantId" claims), with a test-only
/// secret that <see cref="ConfigurableBackendFactory"/> also feeds to Business.API.
/// </summary>
internal static class TestJwt
{
    public const string Secret = "integration-test-secret-key-minimum-32-characters-long";
    public const string Issuer = "identity-api";
    public const string Audience = "business-assistant-clients";

    public static string Create(Guid tenantId, Guid userId)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new Claim("tenantId", tenantId.ToString()),
        };

        var credentials = new SigningCredentials(
            new SymmetricSecurityKey(Encoding.UTF8.GetBytes(Secret)), SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(Issuer, Audience, claims, expires: DateTime.UtcNow.AddHours(1), signingCredentials: credentials);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
