using Identity.Application.Repositories;
using Identity.Application.UseCases.ActivateUser;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.ActivateUser;

public class ActivateUserCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly ActivateUserCommandHandler _handler;
    private readonly Tenant _tenant = TestData.Tenant();

    public ActivateUserCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _handler = new ActivateUserCommandHandler(_unitOfWork.Object);
    }

    private User UserInDb(UserRole role, string email = "mika@example.com")
    {
        var user = User.Create("Mika", "Mikic", email, "+381600000002", "hash", _tenant.Id, role);
        _users.Setup(u => u.GetByIdAsync(user.Id, _tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        return user;
    }

    private User Caller(UserRole role) => UserInDb(role, "caller@example.com");

    private User DeactivatedTarget(UserRole role)
    {
        var user = UserInDb(role);
        user.Deactivate();
        return user;
    }

    [Fact]
    public async Task Handle_AdminActivatesMember_Activates()
    {
        var target = DeactivatedTarget(UserRole.Member);

        var result = await _handler.Handle(new ActivateUserCommand(_tenant.Id, Caller(UserRole.Admin).Id, target.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        target.IsActive.Should().BeTrue();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_AdminActivatesOwner_ReturnsForbidden()
    {
        var target = DeactivatedTarget(UserRole.Owner);

        var result = await _handler.Handle(new ActivateUserCommand(_tenant.Id, Caller(UserRole.Admin).Id, target.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_CallerDemotedToMemberInDb_ReturnsForbidden()
    {
        var target = DeactivatedTarget(UserRole.Member);

        var result = await _handler.Handle(new ActivateUserCommand(_tenant.Id, Caller(UserRole.Member).Id, target.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_DeactivatedCaller_ReturnsForbidden()
    {
        var caller = Caller(UserRole.Owner);
        caller.Deactivate();
        var target = DeactivatedTarget(UserRole.Member);

        var result = await _handler.Handle(new ActivateUserCommand(_tenant.Id, caller.Id, target.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        target.IsActive.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_UserOfAnotherTenant_ReturnsNotFound()
    {
        var result = await _handler.Handle(new ActivateUserCommand(_tenant.Id, Caller(UserRole.Owner).Id, Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
