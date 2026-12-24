using Identity.Application.Repositories;
using Identity.Application.UseCases.Common;
using Identity.Application.UseCases.UpdateTenant;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.UpdateTenant;

public class UpdateTenantCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly UpdateTenantCommandHandler _handler;

    public UpdateTenantCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _handler = new UpdateTenantCommandHandler(_unitOfWork.Object);
    }

    private static UpdateTenantCommand Command(Guid id, string? logoUrl = "https://example.com/logo.png") =>
        new(id, "Renamed", "#112233", "#445566", "#778899", logoUrl, "RSD",
            new TenantModulesDto(false, true, false), new FeatureFlagsDto(false, true));

    [Fact]
    public async Task Handle_ExistingTenant_UpdatesEverythingExceptSlugAndType()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(Command(tenant.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        tenant.Name.Should().Be("Renamed");
        tenant.PrimaryColor.Should().Be("#112233");
        tenant.AccentColor.Should().Be("#445566");
        tenant.ErrorColor.Should().Be("#778899");
        tenant.LogoUrl.Should().Be("https://example.com/logo.png");
        tenant.Currency.Should().Be("RSD");
        tenant.Modules.Events.Should().BeFalse();
        tenant.Modules.Inventory.Should().BeTrue();
        tenant.FeatureFlags.ThemeChange.Should().BeFalse();
        tenant.Slug.Should().Be("acme");
        tenant.Type.Should().Be(TenantType.Rental);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_BlankLogoUrl_StoresNull()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetByIdAsync(tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(tenant);

        var result = await _handler.Handle(Command(tenant.Id, logoUrl: "   "), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        tenant.LogoUrl.Should().BeNull();
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        _tenants.Setup(t => t.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(Command(Guid.NewGuid()), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
