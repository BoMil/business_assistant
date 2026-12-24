using Business.Application.Repositories;
using Business.Application.UseCases.GetEventsSummary;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetEventsSummary;

public class GetEventsSummaryQueryHandlerTests
{
    private static readonly Guid TenantId = Guid.NewGuid();
    private static readonly DateTime From = new(2026, 3, 1, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime To = new(2026, 3, 11, 0, 0, 0, DateTimeKind.Utc);

    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetEventsSummaryQueryHandler _handler;

    public GetEventsSummaryQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _transactions.Setup(t => t.GetTotalsAsync(
                It.IsAny<Guid>(), It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync([]);
        _handler = new GetEventsSummaryQueryHandler(_unitOfWork.Object);
    }

    private void SetupPeriod(DateTime from, DateTime to, params TransactionTotalsRow[] rows) =>
        _transactions.Setup(t => t.GetTotalsAsync(TenantId, from, to, It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(rows.ToList());

    private static GetEventsSummaryQuery Query(params string[] types) => new(TenantId, From, To, types);

    [Fact]
    public async Task Handle_sums_revenue_with_included_costs_and_costs_with_all_costs()
    {
        // assets 1000, included cost 100, not-included cost 50 -> revenue 1100, costs 150, net 950
        SetupPeriod(From, To,
            new TransactionTotalsRow(From, null, false, 1000m, 100m, 150m),
            new TransactionTotalsRow(From.AddDays(1), null, false, 200m, 0m, 20m));

        var result = await _handler.Handle(Query(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.Revenue.Should().Be(1300m);
        result.Value.Costs.Should().Be(170m);
        result.Value.Net.Should().Be(1130m);
        result.Value.EventCount.Should().Be(2);
        result.Value.CancelledCount.Should().Be(0);
        result.Value.AssetsValue.Should().Be(1200m);
        result.Value.IncludedCosts.Should().Be(100m);
        result.Value.NotIncludedCosts.Should().Be(70m);
    }

    [Fact]
    public async Task Handle_cancelled_events_are_only_counted_in_cancelledCount()
    {
        SetupPeriod(From, To,
            new TransactionTotalsRow(From, null, false, 500m, 0m, 0m),
            new TransactionTotalsRow(From, From.AddHours(1), true, 9999m, 10m, 10m));

        var result = await _handler.Handle(Query(), CancellationToken.None);

        result.Value.Revenue.Should().Be(500m);
        result.Value.Costs.Should().Be(0m);
        result.Value.AssetsValue.Should().Be(500m);
        result.Value.IncludedCosts.Should().Be(0m);
        result.Value.EventCount.Should().Be(1);
        result.Value.CancelledCount.Should().Be(1);
        result.Value.Finished.EventCount.Should().Be(0);
    }

    [Fact]
    public async Task Handle_finished_counts_only_non_cancelled_transactions_whose_to_is_past()
    {
        var past = DateTime.UtcNow.AddDays(-1);
        var future = DateTime.UtcNow.AddDays(1);
        SetupPeriod(From, To,
            new TransactionTotalsRow(From, past, false, 100m, 10m, 30m),    // finished: revenue 110, net 80
            new TransactionTotalsRow(From, future, false, 500m, 0m, 0m),    // in progress
            new TransactionTotalsRow(From, null, false, 700m, 0m, 0m),      // no To -> no status
            new TransactionTotalsRow(From, past, true, 900m, 0m, 0m));      // cancelled

        var result = await _handler.Handle(Query(), CancellationToken.None);

        result.Value.Finished.Should().BeEquivalentTo(new { EventCount = 1, Revenue = 110m, Net = 80m });
        result.Value.EventCount.Should().Be(3);
    }

    [Fact]
    public async Task Handle_previous_is_the_same_length_period_right_before_from()
    {
        var previousFrom = new DateTime(2026, 2, 19, 0, 0, 0, DateTimeKind.Utc);
        SetupPeriod(previousFrom, From,
            new TransactionTotalsRow(previousFrom, previousFrom.AddHours(5), false, 300m, 30m, 40m),
            new TransactionTotalsRow(previousFrom, null, true, 100m, 0m, 0m));

        var result = await _handler.Handle(Query(), CancellationToken.None);

        result.Value.EventCount.Should().Be(0);
        result.Value.Previous.Revenue.Should().Be(330m);
        result.Value.Previous.Costs.Should().Be(40m);
        result.Value.Previous.Net.Should().Be(290m);
        result.Value.Previous.EventCount.Should().Be(1);
        result.Value.Previous.CancelledCount.Should().Be(1);
        result.Value.Previous.AssetsValue.Should().Be(300m);
        result.Value.Previous.IncludedCosts.Should().Be(30m);
        result.Value.Previous.NotIncludedCosts.Should().Be(10m);
        result.Value.Previous.Finished.Should().BeEquivalentTo(new { EventCount = 1, Revenue = 330m, Net = 290m });
        _transactions.Verify(t => t.GetTotalsAsync(TenantId, previousFrom, From, It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()), Times.Once);
        _transactions.Verify(t => t.GetTotalsAsync(TenantId, From, To, It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_parses_types_case_insensitively_and_passes_them_to_both_periods()
    {
        await _handler.Handle(Query("rental", "SALE"), CancellationToken.None);

        _transactions.Verify(t => t.GetTotalsAsync(
            TenantId, It.IsAny<DateTime>(), It.IsAny<DateTime>(),
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.SequenceEqual(new[] { TransactionType.Rental, TransactionType.Sale })),
            It.IsAny<CancellationToken>()), Times.Exactly(2));
    }
}
