using Identity.Application.Services;
using Identity.Application.UseCases.SuperAdminLogin;
using Microsoft.Extensions.Options;

namespace Identity.Tests.Application.UseCases.SuperAdminLogin;

public class SuperAdminLoginCommandHandlerTests
{
    private readonly Mock<IPasswordHasher> _passwordHasher = new();
    private readonly Mock<IJwtProvider> _jwtProvider = new();
    private readonly SuperAdminLoginCommandHandler _handler;

    public SuperAdminLoginCommandHandlerTests()
    {
        _passwordHasher.Setup(h => h.Verify("right-pass", StoredHash)).Returns(true);
        _jwtProvider.Setup(j => j.GenerateSuperAdminAccessToken("admin@example.com")).Returns("token");
        _handler = Handler(StoredHash);
    }

    private const string StoredHash = "$2y$11$stored-hash";

    private SuperAdminLoginCommandHandler Handler(string passwordHash) =>
        new(Options.Create(new SuperAdminOptions { Email = "admin@example.com", PasswordHash = passwordHash }),
            _passwordHasher.Object, _jwtProvider.Object);

    [Theory]
    [InlineData("admin@example.com")]
    [InlineData("Admin@Example.com")]
    public async Task Handle_CorrectCredentials_ReturnsAccessToken(string email)
    {
        var result = await _handler.Handle(new SuperAdminLoginCommand(email, "right-pass"), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.AccessToken.Should().Be("token");
    }

    [Theory]
    [InlineData("admin@example.com", "wrong-pass")]
    [InlineData("other@example.com", "right-pass")]
    public async Task Handle_WrongCredentials_FailsWithSameMessageAsTenantLogin(string email, string password)
    {
        var result = await _handler.Handle(new SuperAdminLoginCommand(email, password), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Message.Should().Be("Invalid email or password.");
        _jwtProvider.Verify(j => j.GenerateSuperAdminAccessToken(It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WrongEmail_StillVerifiesThePassword()
    {
        await _handler.Handle(new SuperAdminLoginCommand("other@example.com", "right-pass"), CancellationToken.None);

        _passwordHasher.Verify(h => h.Verify("right-pass", StoredHash), Times.Once);
    }

    [Theory]
    [InlineData("")]
    [InlineData("CHANGE_ME_IN_PRODUCTION_USE_KEY_VAULT")]
    public async Task Handle_HashNotConfigured_FailsWithoutCallingVerify(string passwordHash)
    {
        var result = await Handler(passwordHash).Handle(new SuperAdminLoginCommand("admin@example.com", "right-pass"), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Message.Should().Be("Invalid email or password.");
        _passwordHasher.Verify(h => h.Verify(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public void ToString_RedactsPassword() =>
        new SuperAdminLoginCommand("admin@example.com", "right-pass").ToString().Should().NotContain("right-pass");
}
