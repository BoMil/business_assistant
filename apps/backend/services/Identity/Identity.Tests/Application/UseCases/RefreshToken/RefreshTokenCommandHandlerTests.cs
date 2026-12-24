using Identity.Application.Repositories;
using Identity.Application.Services;
using Identity.Application.UseCases.RefreshToken;
using DomainRefreshToken = Identity.Domain.Entities.RefreshToken;

namespace Identity.Tests.Application.UseCases.RefreshToken;

public class RefreshTokenCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IRefreshTokenRepository> _refreshTokens = new();
    private readonly Mock<IJwtProvider> _jwtProvider = new();
    private readonly RefreshTokenCommandHandler _handler;

    public RefreshTokenCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _unitOfWork.Setup(u => u.RefreshTokens).Returns(_refreshTokens.Object);
        _handler = new RefreshTokenCommandHandler(_unitOfWork.Object, _jwtProvider.Object);
    }

    [Fact]
    public async Task Handle_DeactivatedTenant_IsRejectedAndTokenIsNotRotated()
    {
        var tenant = TestData.Tenant();
        tenant.Deactivate();
        var user = TestData.UserOf(tenant);
        var existing = DomainRefreshToken.Create(user.Id, "raw");
        _refreshTokens.Setup(r => r.GetByTokenAsync("raw", It.IsAny<CancellationToken>())).ReturnsAsync(existing);
        _users.Setup(u => u.GetByIdAsync(user.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new RefreshTokenCommand("raw"), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Message.Should().Be("Tenant is deactivated.");
        existing.IsRevoked.Should().BeFalse();
    }
}
