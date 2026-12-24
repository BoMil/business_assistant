using Identity.Application.Repositories;
using Identity.Application.UseCases.GetTenantUsers;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.GetTenantUsers;

public class GetTenantUsersQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly GetTenantUsersQueryHandler _handler;

    public GetTenantUsersQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _handler = new GetTenantUsersQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_ExistingTenant_ReturnsItsUsers()
    {
        var tenant = TestData.Tenant();
        var user = User.Create("Mika", "Mikic", "mika@example.com", "+381600000002", "hash", tenant.Id, UserRole.Admin);
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);
        _users.Setup(u => u.GetByTenantIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync([user]);

        var result = await _handler.Handle(new GetTenantUsersQuery(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var dto = result.Value.Should().ContainSingle().Subject;
        dto.Id.Should().Be(user.Id);
        dto.Email.Should().Be("mika@example.com");
        dto.Role.Should().Be(UserRole.Admin);
        dto.IsActive.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(new GetTenantUsersQuery(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
