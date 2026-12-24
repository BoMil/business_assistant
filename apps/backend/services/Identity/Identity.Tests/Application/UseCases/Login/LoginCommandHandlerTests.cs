using Identity.Application.Repositories;
using Identity.Application.Services;
using Identity.Application.UseCases.Login;

namespace Identity.Tests.Application.UseCases.Login;

public class LoginCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IRefreshTokenRepository> _refreshTokens = new();
    private readonly Mock<IPasswordHasher> _passwordHasher = new();
    private readonly Mock<IJwtProvider> _jwtProvider = new();
    private readonly LoginCommandHandler _handler;

    public LoginCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _unitOfWork.Setup(u => u.RefreshTokens).Returns(_refreshTokens.Object);
        _passwordHasher.Setup(h => h.Verify("pass", "hash")).Returns(true);
        _handler = new LoginCommandHandler(_unitOfWork.Object, _passwordHasher.Object, _jwtProvider.Object);
    }

    [Fact]
    public async Task Handle_DeactivatedTenant_IsRejected()
    {
        var tenant = TestData.Tenant();
        tenant.Deactivate();
        var user = TestData.UserOf(tenant);
        _users.Setup(u => u.GetByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new LoginCommand(user.Email, "pass"), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Message.Should().Be("Tenant is deactivated.");
        _jwtProvider.Verify(j => j.GenerateAccessToken(It.IsAny<Identity.Domain.Entities.User>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeactivatedUser_IsRejected()
    {
        var user = TestData.UserOf(TestData.Tenant());
        user.Deactivate();
        _users.Setup(u => u.GetByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new LoginCommand(user.Email, "pass"), CancellationToken.None);

        result.Errors[0].Message.Should().Be("Account is deactivated.");
        _jwtProvider.Verify(j => j.GenerateAccessToken(It.IsAny<Identity.Domain.Entities.User>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DeactivatedTenantWithWrongPassword_ReportsInvalidCredentials()
    {
        var tenant = TestData.Tenant();
        tenant.Deactivate();
        var user = TestData.UserOf(tenant);
        _users.Setup(u => u.GetByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new LoginCommand(user.Email, "wrong-pass"), CancellationToken.None);

        result.Errors[0].Message.Should().Be("Invalid email or password.");
    }

    [Fact]
    public async Task Handle_UnknownEmail_StillVerifiesPassword()
    {
        var result = await _handler.Handle(new LoginCommand("nobody@example.com", "pass"), CancellationToken.None);

        result.Errors[0].Message.Should().Be("Invalid email or password.");
        _passwordHasher.Verify(h => h.Verify("pass", It.Is<string>(hash => hash.StartsWith("$2y$11$"))), Times.Once);
    }

    [Fact]
    public async Task Handle_ActiveTenant_Succeeds()
    {
        var user = TestData.UserOf(TestData.Tenant());
        _users.Setup(u => u.GetByEmailAsync(user.Email, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new LoginCommand(user.Email, "pass"), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
    }
}
