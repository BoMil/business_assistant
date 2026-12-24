using Business.Application.Repositories;
using Business.Application.UseCases.GetAssetStatistics;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetAssetStatistics;

public class GetAssetStatisticsQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetAssetStatisticsQueryHandler _handler;

    public GetAssetStatisticsQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetAssetStatisticsQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_sorts_assets_by_revenue_and_groups_categories_including_uncategorized()
    {
        var tenantId = Guid.NewGuid();
        var furniture = Guid.NewGuid();
        var chairs = new AssetTotalsRow(Guid.NewGuid(), "Stolice", furniture, "Namestaj", 3, 40, 400m);
        var tables = new AssetTotalsRow(Guid.NewGuid(), "Stolovi", furniture, "Namestaj", 2, 5, 1000m);
        var lights = new AssetTotalsRow(Guid.NewGuid(), "Svetla", null, null, 1, 10, 600m);
        var from = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        _transactions.Setup(t => t.GetAssetTotalsAsync(tenantId, from, from.AddMonths(1), It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([chairs, tables, lights]);

        var result = await _handler.Handle(new GetAssetStatisticsQuery(tenantId, from, from.AddMonths(1), []), CancellationToken.None);

        result.Value.Assets.Select(a => a.Name).Should().Equal("Stolovi", "Svetla", "Stolice");
        result.Value.Assets[0].Should().BeEquivalentTo(new { tables.AssetId, EventCount = 2, Quantity = 5, Revenue = 1000m, CategoryName = "Namestaj" });
        result.Value.Categories.Should().HaveCount(2);
        result.Value.Categories[0].Should().BeEquivalentTo(new { CategoryId = (Guid?)furniture, CategoryName = "Namestaj", Revenue = 1400m, Quantity = 45 });
        result.Value.Categories[1].Should().BeEquivalentTo(new { CategoryId = (Guid?)null, CategoryName = (string?)null, Revenue = 600m, Quantity = 10 });
    }

    [Fact]
    public async Task Handle_parses_types_case_insensitively_and_passes_them_to_the_repository()
    {
        var tenantId = Guid.NewGuid();
        var from = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        _transactions.Setup(t => t.GetAssetTotalsAsync(
                It.IsAny<Guid>(), It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);

        await _handler.Handle(new GetAssetStatisticsQuery(tenantId, from, from.AddMonths(1), ["rental", "SALE"]), CancellationToken.None);

        _transactions.Verify(t => t.GetAssetTotalsAsync(
            tenantId, from, from.AddMonths(1),
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.SequenceEqual(new[] { TransactionType.Rental, TransactionType.Sale })),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
