using Identity.Application.Repositories;
using Identity.Application.UseCases.ActivateTenant;
using Identity.Domain.Entities;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.ActivateTenant;

public class ActivateTenantCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly ActivateTenantCommandHandler _handler;

    public ActivateTenantCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _handler = new ActivateTenantCommandHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_ExistingTenant_Sets_IsActive_True()
    {
        var tenant = TestData.Tenant();
        tenant.Deactivate();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(new ActivateTenantCommand(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        tenant.IsActive.Should().Be(true);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(new ActivateTenantCommand(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
