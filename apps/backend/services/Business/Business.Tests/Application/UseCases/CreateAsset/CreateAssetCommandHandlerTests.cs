using Business.Application.Repositories;
using Business.Application.UseCases.CreateAsset;
using Business.Domain.Entities;
using MassTransit;
using Microsoft.Extensions.Logging.Abstractions;
using Shared.Domain.Errors;

namespace Business.Tests.Application.UseCases.CreateAsset;

public class CreateAssetCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IAssetRepository> _assets = new();
    private readonly Mock<ICategoryRepository> _categories = new();
    private readonly CreateAssetCommandHandler _handler;

    public CreateAssetCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Assets).Returns(_assets.Object);
        _unitOfWork.Setup(u => u.Categories).Returns(_categories.Object);
        _handler = new CreateAssetCommandHandler(
            _unitOfWork.Object, new Mock<IPublishEndpoint>().Object, NullLogger<CreateAssetCommandHandler>.Instance);
    }

    private static CreateAssetCommand Command(Guid tenantId, Guid? categoryId) =>
        new(tenantId, Guid.NewGuid(), "Stolica", categoryId, null, null, 10m, 5, null);

    [Fact]
    public async Task Handle_CategoryNotInTenant_ReturnsNotFoundAndSavesNothing()
    {
        var command = Command(Guid.NewGuid(), Guid.NewGuid());

        var result = await _handler.Handle(command, CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().BeOfType<NotFoundError>();
        _categories.Verify(c => c.GetByIdAsync(command.CategoryId!.Value, command.TenantId, It.IsAny<CancellationToken>()), Times.Once);
        _assets.Verify(a => a.AddAsync(It.IsAny<Asset>(), It.IsAny<CancellationToken>()), Times.Never);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_OwnCategory_Succeeds()
    {
        var tenantId = Guid.NewGuid();
        var category = Category.Create(tenantId, "Stolice", null);
        _categories.Setup(c => c.GetByIdAsync(category.Id, tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(category);

        var result = await _handler.Handle(Command(tenantId, category.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_NoCategory_SkipsTheLookup()
    {
        var result = await _handler.Handle(Command(Guid.NewGuid(), null), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _categories.Verify(c => c.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
    }
}
