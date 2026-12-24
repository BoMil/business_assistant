using Identity.Application.UseCases.SuperAdminLogin;
using Identity.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;

namespace Identity.Tests.Infrastructure;

public class JwtProviderTests
{
    [Fact]
    public void GenerateSuperAdminAccessToken_ExpiresAfterSuperAdminTokenExpiryMinutes()
    {
        var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Secret"] = "unit-test-secret-at-least-32-characters-long",
            ["Jwt:Issuer"] = "test-issuer",
            ["Jwt:Audience"] = "test-audience",
            ["Jwt:ExpiryMinutes"] = "60",
        }).Build();
        var provider = new JwtProvider(configuration, Options.Create(new SuperAdminOptions { TokenExpiryMinutes = 480 }));

        var token = new JsonWebTokenHandler().ReadJsonWebToken(provider.GenerateSuperAdminAccessToken("admin@example.com"));

        token.ValidTo.Should().BeCloseTo(DateTime.UtcNow.AddMinutes(480), TimeSpan.FromMinutes(1));
    }
}
