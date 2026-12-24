using Identity.Application.Repositories;
using Identity.Application.Services;
using Identity.Application.UseCases.AddTenantUser;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.AddTenantUser;

public class AddTenantUserCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IPasswordHasher> _passwordHasher = new();
    private readonly AddTenantUserCommandHandler _handler;

    public AddTenantUserCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _passwordHasher.Setup(h => h.Hash(It.IsAny<string>())).Returns("hash");
        _handler = new AddTenantUserCommandHandler(_unitOfWork.Object, _passwordHasher.Object);
    }

    private static AddTenantUserCommand Command(Guid tenantId, UserRole role = UserRole.Member, Guid? callerId = null) =>
        new(tenantId, "Mika", "Mikic", "mika@example.com", "+381600000002", "member-pass-123", role, callerId);

    private User CallerInDb(Tenant tenant, UserRole role, bool isActive = true)
    {
        var caller = User.Create("Caller", "Callerovic", "caller@example.com", "+381600000003", "hash", tenant.Id, role);
        if (!isActive)
            caller.Deactivate();
        _users.Setup(u => u.GetByIdAsync(caller.Id, tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(caller);
        return caller;
    }

    [Fact]
    public async Task Handle_ExistingTenant_AddsUserUnderThatTenant()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);
        User? added = null;
        _users.Setup(u => u.AddAsync(It.IsAny<User>(), It.IsAny<CancellationToken>()))
            .Callback<User, CancellationToken>((user, _) => added = user);

        var result = await _handler.Handle(Command(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        added!.TenantId.Should().Be(tenant.Id);
        result.Value.Should().Be(added.Id);
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFoundAndAddsNothing()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(Command(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
        _users.Verify(u => u.AddAsync(It.IsAny<User>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_AdminAddingOwner_ReturnsForbiddenAndAddsNothing()
    {
        // Also covers a stale token: the JWT may still say Owner, the database says Admin.
        var tenant = TestData.Tenant();
        var caller = CallerInDb(tenant, UserRole.Admin);

        var result = await _handler.Handle(Command(tenant.Id, UserRole.Owner, caller.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        _users.Verify(u => u.AddAsync(It.IsAny<User>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Theory]
    [InlineData(UserRole.Owner, false)] // deactivated in the database
    [InlineData(UserRole.Member, true)] // demoted in the database
    public async Task Handle_CallerNotAnActiveOwnerOrAdminInDb_ReturnsForbidden(UserRole callerRole, bool isActive)
    {
        var tenant = TestData.Tenant();
        var caller = CallerInDb(tenant, callerRole, isActive);

        var result = await _handler.Handle(Command(tenant.Id, UserRole.Member, caller.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        _users.Verify(u => u.AddAsync(It.IsAny<User>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_OwnerAddingOwner_AddsOwner()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);
        var caller = CallerInDb(tenant, UserRole.Owner);

        var result = await _handler.Handle(Command(tenant.Id, UserRole.Owner, caller.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _users.Verify(u => u.AddAsync(It.Is<User>(x => x.Role == UserRole.Owner), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_SuperAdminAddingOwner_AddsOwner()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(Command(tenant.Id, UserRole.Owner, callerId: null), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _users.Verify(u => u.AddAsync(It.Is<User>(x => x.Role == UserRole.Owner), It.IsAny<CancellationToken>()), Times.Once);
    }
}
