using Identity.Application.Repositories;
using Identity.Application.UseCases.UpdateMyTenant;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.UpdateMyTenant;

public class UpdateMyTenantCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly UpdateMyTenantCommandHandler _handler;
    private readonly Tenant _tenant = TestData.Tenant();

    public UpdateMyTenantCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _tenants.Setup(t => t.GetByIdAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(_tenant);
        _handler = new UpdateMyTenantCommandHandler(_unitOfWork.Object);
    }

    private User Caller(UserRole role)
    {
        var user = User.Create("Mika", "Mikic", "caller@example.com", "+381600000002", "hash", _tenant.Id, role);
        _users.Setup(u => u.GetByIdAsync(user.Id, _tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);
        return user;
    }

    private UpdateMyTenantCommand Command(User caller, string? logoUrl = "https://example.com/logo.png") =>
        new(_tenant.Id, caller.Id, "Renamed", "#112233", "#445566", "#778899", logoUrl, "RSD");

    [Theory]
    [InlineData(UserRole.Owner)]
    [InlineData(UserRole.Admin)]
    public async Task Handle_OwnerOrAdmin_UpdatesSettingsButNotModulesOrFlags(UserRole role)
    {
        var modules = _tenant.Modules;
        var flags = _tenant.FeatureFlags;

        var result = await _handler.Handle(Command(Caller(role)), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _tenant.Name.Should().Be("Renamed");
        _tenant.PrimaryColor.Should().Be("#112233");
        _tenant.AccentColor.Should().Be("#445566");
        _tenant.ErrorColor.Should().Be("#778899");
        _tenant.LogoUrl.Should().Be("https://example.com/logo.png");
        _tenant.Currency.Should().Be("RSD");
        _tenant.Modules.Should().BeSameAs(modules);
        _tenant.FeatureFlags.Should().BeSameAs(flags);
        _tenant.Slug.Should().Be("acme");
        _tenant.Type.Should().Be(TenantType.Rental);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Handle_EmptyLogoUrl_StoresNull(string? logoUrl)
    {
        _tenant.UpdateBranding("https://example.com/old.png", _tenant.PrimaryColor, _tenant.AccentColor, _tenant.ErrorColor);

        await _handler.Handle(Command(Caller(UserRole.Owner), logoUrl), CancellationToken.None);

        _tenant.LogoUrl.Should().BeNull();
    }

    [Fact]
    public async Task Handle_CallerDemotedToMemberInDb_ReturnsForbidden()
    {
        var result = await _handler.Handle(Command(Caller(UserRole.Member)), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        _tenant.Name.Should().Be("Acme Rental");
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_InactiveCaller_ReturnsForbidden()
    {
        var caller = Caller(UserRole.Owner);
        caller.Deactivate();

        var result = await _handler.Handle(Command(caller), CancellationToken.None);

        result.Errors[0].Should().BeOfType<ForbiddenError>();
        _tenant.Name.Should().Be("Acme Rental");
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_MissingTenant_ReturnsNotFound()
    {
        var caller = Caller(UserRole.Owner);
        _tenants.Setup(t => t.GetByIdAsync(_tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync((Tenant?)null);

        var result = await _handler.Handle(Command(caller), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
