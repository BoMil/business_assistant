using Identity.Application.Repositories;
using Identity.Application.UseCases.DeactivateTenant;
using Identity.Domain.Entities;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.DeactivateTenant;

public class DeactivateTenantCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly DeactivateTenantCommandHandler _handler;

    public DeactivateTenantCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _handler = new DeactivateTenantCommandHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_ExistingTenant_Sets_IsActive_False()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(new DeactivateTenantCommand(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        tenant.IsActive.Should().Be(false);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(new DeactivateTenantCommand(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
