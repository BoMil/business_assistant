using Identity.Application.Repositories;
using Identity.Application.UseCases.ChangeUserRole;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.ChangeUserRole;

public class ChangeUserRoleCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly ChangeUserRoleCommandHandler _handler;
    private readonly Tenant _tenant = TestData.Tenant();

    public ChangeUserRoleCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _handler = new ChangeUserRoleCommandHandler(_unitOfWork.Object);
    }

    private User UserInDb(UserRole role, string email = "mika@example.com")
    {
        var user = User.Create("Mika", "Mikic", email, "+381600000002", "hash", _tenant.Id, role);
        _users.Setup(u => u.GetByIdAsync(user.Id, _tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        return user;
    }

    private User Caller(UserRole role = UserRole.Owner) => UserInDb(role, "caller@example.com");

    private ChangeUserRoleCommand Command(User caller, User target, UserRole newRole) =>
        new(_tenant.Id, caller.Id, target.Id, newRole);

    [Fact]
    public async Task Handle_OwnerPromotesMember_ChangesRole()
    {
        var target = UserInDb(UserRole.Member);

        var result = await _handler.Handle(Command(Caller(), target, UserRole.Admin), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        target.Role.Should().Be(UserRole.Admin);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_Admin_ReturnsForbidden()
    {
        // Also covers a stale token: the JWT may still say Owner, the database says Admin.
        var target = UserInDb(UserRole.Member);

        var result = await _handler.Handle(Command(Caller(UserRole.Admin), target, UserRole.Admin), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.Role.Should().Be(UserRole.Member);
    }

    [Fact]
    public async Task Handle_DeactivatedOwnerCaller_ReturnsForbidden()
    {
        var caller = Caller();
        caller.Deactivate();
        var target = UserInDb(UserRole.Member);

        var result = await _handler.Handle(Command(caller, target, UserRole.Admin), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.Role.Should().Be(UserRole.Member);
    }

    [Fact]
    public async Task Handle_OwnRole_Fails()
    {
        var caller = Caller();

        var result = await _handler.Handle(Command(caller, caller, UserRole.Admin), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().NotBeOfType<ForbiddenError>();
        caller.Role.Should().Be(UserRole.Owner);
    }

    [Fact]
    public async Task Handle_DemotingLastActiveOwner_Fails()
    {
        var target = UserInDb(UserRole.Owner);
        _users.Setup(u => u.CountActiveOwnersAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(1);

        var result = await _handler.Handle(Command(Caller(), target, UserRole.Member), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        target.Role.Should().Be(UserRole.Owner);
    }

    [Fact]
    public async Task Handle_DemotingOwner_WhenAnotherActiveOwnerRemains_Succeeds()
    {
        var target = UserInDb(UserRole.Owner);
        _users.Setup(u => u.CountActiveOwnersAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(2);

        var result = await _handler.Handle(Command(Caller(), target, UserRole.Admin), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        target.Role.Should().Be(UserRole.Admin);
    }

    [Fact]
    public async Task Handle_UserOfAnotherTenant_ReturnsNotFound()
    {
        var result = await _handler.Handle(new ChangeUserRoleCommand(_tenant.Id, Caller().Id, Guid.NewGuid(), UserRole.Admin), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
