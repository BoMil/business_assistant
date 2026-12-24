using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Identity.Application.Services;
using Identity.Application.UseCases.SuperAdminLogin;
using Identity.Domain.Entities;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Identity.Infrastructure;

/// <summary>
/// JWT implementation of <see cref="IJwtProvider"/>.
/// Reads Jwt:Secret, Jwt:Issuer, Jwt:Audience, and Jwt:ExpiryMinutes from configuration (appsettings.json).
/// The super-admin token uses SuperAdmin:TokenExpiryMinutes instead.
/// </summary>
internal sealed class JwtProvider(IConfiguration configuration, IOptions<SuperAdminOptions> superAdminOptions) : IJwtProvider
{
    public string GenerateAccessToken(User user)
    {
        // Claims are key-value pairs embedded inside the token payload.
        // The client can read them without contacting the server (the token is self-contained).
        // "sub" = subject (standard JWT claim for the user's unique ID)
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, user.Email),
            new Claim("role", user.Role.ToString()),
            new Claim("tenantId", user.TenantId.ToString())
        };

        return WriteToken(claims, double.Parse(configuration["Jwt:ExpiryMinutes"]!));
    }

    /// <summary>
    /// The super admin is not a User row and belongs to no tenant, so there is no "tenantId" claim.
    /// "sub" is Guid.Empty so code that parses "sub" as a Guid doesn't throw.
    /// </summary>
    public string GenerateSuperAdminAccessToken(string email)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, Guid.Empty.ToString()),
            new Claim(JwtRegisteredClaimNames.Email, email),
            new Claim("role", "SuperAdmin")
        };

        return WriteToken(claims, superAdminOptions.Value.TokenExpiryMinutes);
    }

    private string WriteToken(Claim[] claims, double expiryMinutes)
    {
        // The secret is used to sign the token with HMAC-SHA256.
        // Anyone with this secret can forge tokens, so it must never be exposed publicly.
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(configuration["Jwt:Secret"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var expiry = DateTime.UtcNow.AddMinutes(expiryMinutes);

        var token = new JwtSecurityToken(
            issuer: configuration["Jwt:Issuer"],
            audience: configuration["Jwt:Audience"],
            claims: claims,
            expires: expiry,
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshToken()
    {
        // The refresh token is an opaque random string — it carries no data.
        // It is stored in the database and exchanged for a new access token when the access token expires.
        // 64 random bytes → 86-character Base64 string, cryptographically secure.
        var bytes = RandomNumberGenerator.GetBytes(64);
        return Convert.ToBase64String(bytes);
    }
}
