using Business.Application.Repositories;
using Business.Application.UseCases.GetTransactionStatistics;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetTransactionStatistics;

public class GetTransactionStatisticsQueryHandlerTests
{
    private static readonly Guid TenantId = Guid.NewGuid();
    private static readonly DateTime From = new(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc);

    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetTransactionStatisticsQueryHandler _handler;

    public GetTransactionStatisticsQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetTransactionStatisticsQueryHandler(_unitOfWork.Object);
    }

    private void SetupRows(params TransactionStatisticsRow[] rows) =>
        _transactions.Setup(t => t.GetStatisticsRowsAsync(
                TenantId, It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(rows.ToList());

    private static TransactionStatisticsRow Row(DateTime from, DateTime? to, bool isCancelled = false, decimal assetsTotal = 0m, params TransactionCostRow[] costs) =>
        new(Guid.NewGuid(), "Proslava", TransactionType.Rental, DateTime.SpecifyKind(from, DateTimeKind.Unspecified), to, isCancelled, null, null, assetsTotal, costs.ToList());

    private Task<FluentResults.Result<Business.Application.UseCases.Common.TransactionsStatisticsDto>> Handle(params string[] types) =>
        _handler.Handle(new GetTransactionStatisticsQuery(TenantId, From, From.AddYears(2), types), CancellationToken.None);

    [Fact]
    public async Task Handle_computes_money_like_the_transaction_mapper()
    {
        // assets 200, included 30, not included 20 -> revenue 230, costs total 50, net 180
        SetupRows(Row(From, From.AddHours(5), assetsTotal: 200m,
            costs: [new TransactionCostRow("Dostava", 30m, true), new TransactionCostRow("Gorivo", 20m, false)]));

        var result = await Handle();

        var item = result.Value.Items.Should().ContainSingle().Subject;
        item.Should().BeEquivalentTo(new { AssetsValue = 200m, Revenue = 230m, CostsTotal = 50m, Net = 180m });
        item.Costs.Should().BeEquivalentTo(new[]
        {
            new { Title = "Dostava", Cost = 30m, IsIncludedInTotalCost = true },
            new { Title = "Gorivo", Cost = 20m, IsIncludedInTotalCost = false },
        }, o => o.WithStrictOrdering());
        item.From.Kind.Should().Be(DateTimeKind.Utc);
        item.To!.Value.Kind.Should().Be(DateTimeKind.Utc);
    }

    [Fact]
    public async Task Handle_sets_status_from_the_transaction_rule()
    {
        var now = DateTime.UtcNow;
        SetupRows(
            Row(now.AddDays(1), now.AddDays(2)),                     // Pending
            Row(now.AddHours(-1), now.AddHours(1)),                  // InProgress
            Row(now.AddDays(-2), now.AddDays(-1)),                   // Finished
            Row(now.AddDays(-2), now.AddDays(-1), isCancelled: true), // Canceled
            Row(now.AddDays(-2), null));                             // no To -> null

        var result = await Handle();

        result.Value.Items.Select(i => i.Status).Should().Equal(
            TransactionStatus.Pending, TransactionStatus.InProgress, TransactionStatus.Finished, TransactionStatus.Canceled, null);
    }

    [Fact]
    public async Task Handle_passes_parsed_types_to_the_repository()
    {
        SetupRows();

        await Handle("sale");

        _transactions.Verify(t => t.GetStatisticsRowsAsync(
            TenantId, From, From.AddYears(2),
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.SequenceEqual(new[] { TransactionType.Sale })),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
