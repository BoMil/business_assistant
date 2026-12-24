using Identity.Application.Repositories;
using Identity.Application.UseCases.DeactivateUser;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;
using DomainRefreshToken = Identity.Domain.Entities.RefreshToken;

namespace Identity.Tests.Application.UseCases.DeactivateUser;

public class DeactivateUserCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IRefreshTokenRepository> _refreshTokens = new();
    private readonly DeactivateUserCommandHandler _handler;
    private readonly Tenant _tenant = TestData.Tenant();

    public DeactivateUserCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _unitOfWork.Setup(u => u.RefreshTokens).Returns(_refreshTokens.Object);
        _refreshTokens.Setup(r => r.GetActiveByUserIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync([]);
        _handler = new DeactivateUserCommandHandler(_unitOfWork.Object);
    }

    private User UserInDb(UserRole role, string email = "mika@example.com")
    {
        var user = User.Create("Mika", "Mikic", email, "+381600000002", "hash", _tenant.Id, role);
        _users.Setup(u => u.GetByIdAsync(user.Id, _tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        return user;
    }

    private User Caller(UserRole role) => UserInDb(role, "caller@example.com");

    private DeactivateUserCommand Command(User caller, User target) => new(_tenant.Id, caller.Id, target.Id);

    [Fact]
    public async Task Handle_AdminDeactivatesMember_DeactivatesAndRevokesRefreshTokens()
    {
        var target = UserInDb(UserRole.Member);
        var token = DomainRefreshToken.Create(target.Id, "raw-token");
        _refreshTokens.Setup(r => r.GetActiveByUserIdAsync(target.Id, It.IsAny<CancellationToken>())).ReturnsAsync([token]);

        var result = await _handler.Handle(Command(Caller(UserRole.Admin), target), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        target.IsActive.Should().BeFalse();
        token.IsRevoked.Should().BeTrue();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_Self_FailsAndKeepsUserActive()
    {
        var caller = Caller(UserRole.Admin);

        var result = await _handler.Handle(Command(caller, caller), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().NotBeOfType<ForbiddenError>();
        caller.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_AdminDeactivatesOwner_ReturnsForbidden()
    {
        var target = UserInDb(UserRole.Owner);

        var result = await _handler.Handle(Command(Caller(UserRole.Admin), target), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_CallerDemotedToMemberInDb_ReturnsForbidden()
    {
        var target = UserInDb(UserRole.Member);

        var result = await _handler.Handle(Command(Caller(UserRole.Member), target), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_CallerDemotedToAdminInDb_CannotDeactivateOwner()
    {
        // The token would still say Owner; the handler only trusts the database.
        var target = UserInDb(UserRole.Owner);

        var result = await _handler.Handle(Command(Caller(UserRole.Admin), target), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
    }

    [Fact]
    public async Task Handle_DeactivatedCaller_ReturnsForbidden()
    {
        var caller = Caller(UserRole.Owner);
        caller.Deactivate();
        var target = UserInDb(UserRole.Member);

        var result = await _handler.Handle(Command(caller, target), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_LastActiveOwner_Fails()
    {
        var target = UserInDb(UserRole.Owner);
        _users.Setup(u => u.CountActiveOwnersAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var result = await _handler.Handle(Command(Caller(UserRole.Owner), target), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().NotBeOfType<ForbiddenError>();
        target.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_OwnerDeactivatesAnotherOwner_WhenAnotherActiveOwnerRemains_Succeeds()
    {
        var target = UserInDb(UserRole.Owner);
        _users.Setup(u => u.CountActiveOwnersAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(2);

        var result = await _handler.Handle(Command(Caller(UserRole.Owner), target), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        target.IsActive.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_UserOfAnotherTenant_ReturnsNotFound()
    {
        var caller = Caller(UserRole.Owner);

        var result = await _handler.Handle(new DeactivateUserCommand(_tenant.Id, caller.Id, Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
