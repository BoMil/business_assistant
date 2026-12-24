using Business.Application.Repositories;
using Business.Application.UseCases.UpdateAsset;
using Business.Domain.Entities;
using Shared.Domain.Errors;

namespace Business.Tests.Application.UseCases.UpdateAsset;

public class UpdateAssetCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IAssetRepository> _assets = new();
    private readonly Mock<ICategoryRepository> _categories = new();
    private readonly UpdateAssetCommandHandler _handler;
    private readonly Guid _tenantId = Guid.NewGuid();
    private readonly Asset _asset;

    public UpdateAssetCommandHandlerTests()
    {
        _asset = Asset.Create(_tenantId, "Stolica", null, null, null, 10m, 5, null);
        _assets.Setup(a => a.GetByIdAsync(_asset.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_asset);
        _unitOfWork.Setup(u => u.Assets).Returns(_assets.Object);
        _unitOfWork.Setup(u => u.Categories).Returns(_categories.Object);
        _handler = new UpdateAssetCommandHandler(_unitOfWork.Object);
    }

    private UpdateAssetCommand Command(Guid? categoryId) =>
        new(_asset.Id, _tenantId, "Sto", categoryId, null, null, 20m, 3, null);

    [Fact]
    public async Task Handle_CategoryNotInTenant_ReturnsNotFoundAndLeavesAssetUnchanged()
    {
        var result = await _handler.Handle(Command(Guid.NewGuid()), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().BeOfType<NotFoundError>();
        _asset.Name.Should().Be("Stolica");
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_OwnCategory_UpdatesTheAsset()
    {
        var category = Category.Create(_tenantId, "Stolovi", null);
        _categories.Setup(c => c.GetByIdAsync(category.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(category);

        var result = await _handler.Handle(Command(category.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _asset.CategoryId.Should().Be(category.Id);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }
}
