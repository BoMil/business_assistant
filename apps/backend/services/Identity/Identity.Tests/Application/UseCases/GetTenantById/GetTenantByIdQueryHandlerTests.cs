using Identity.Application.Repositories;
using Identity.Application.UseCases.GetTenantById;
using Identity.Domain.Entities;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.GetTenantById;

public class GetTenantByIdQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly GetTenantByIdQueryHandler _handler;

    public GetTenantByIdQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _handler = new GetTenantByIdQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_ExistingTenant_ReturnsDetail()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);
        _users.Setup(u => u.CountActiveByTenantIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(2);

        var result = await _handler.Handle(new GetTenantByIdQuery(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.AccentColor.Should().Be("#00BCD4");
        result.Value.ErrorColor.Should().Be("#EB2E25");
        result.Value.Modules.Events.Should().BeTrue();
        result.Value.FeatureFlags.ThemeChange.Should().BeTrue();
        result.Value.UserCount.Should().Be(2);
        result.Value.HasFirebaseConfig.Should().BeFalse();
    }

    [Fact]
    public async Task Handle_TenantWithFirebaseConfig_ReportsOnlyThatItIsSet()
    {
        var tenant = TestData.Tenant();
        tenant.SetFirebaseConfig("key", "app", "project", "sender", "bucket", "encrypted");
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(new GetTenantByIdQuery(tenant.Id), CancellationToken.None);

        result.Value.HasFirebaseConfig.Should().BeTrue();
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(new GetTenantByIdQuery(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
