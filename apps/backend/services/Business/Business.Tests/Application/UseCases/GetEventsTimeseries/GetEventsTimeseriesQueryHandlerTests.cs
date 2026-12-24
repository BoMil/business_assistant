using Business.Application.Repositories;
using Business.Application.UseCases.GetEventsTimeseries;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetEventsTimeseries;

public class GetEventsTimeseriesQueryHandlerTests
{
    private const string Belgrade = "Europe/Belgrade";
    private static readonly Guid TenantId = Guid.NewGuid();

    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetEventsTimeseriesQueryHandler _handler;

    public GetEventsTimeseriesQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetEventsTimeseriesQueryHandler(_unitOfWork.Object);
    }

    private static DateTime Utc(int year, int month, int day, int hour = 0, int minute = 0) =>
        new(year, month, day, hour, minute, 0, DateTimeKind.Utc);

    private void SetupRows(params TransactionTotalsRow[] rows) =>
        _transactions.Setup(t => t.GetTotalsAsync(TenantId, It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(rows.ToList());

    [Fact]
    public async Task Day_buckets_include_empty_days_and_skip_cancelled_events()
    {
        // Belgrade is UTC+1 in January: local midnight 1 Jan = 31 Dec 23:00 UTC.
        SetupRows(
            new TransactionTotalsRow(Utc(2026, 1, 1, 10), null, false, 100m, 10m, 30m),
            new TransactionTotalsRow(Utc(2026, 1, 3, 10), null, false, 50m, 0m, 0m),
            new TransactionTotalsRow(Utc(2026, 1, 3, 11), null, true, 999m, 0m, 0m));

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2025, 12, 31, 23), Utc(2026, 1, 3, 23), "day", Belgrade, []),
            CancellationToken.None);

        result.Value.Select(b => b.PeriodStart).Should().Equal(Utc(2025, 12, 31, 23), Utc(2026, 1, 1, 23), Utc(2026, 1, 2, 23));
        result.Value[0].Should().BeEquivalentTo(new { Revenue = 110m, Costs = 30m, Net = 80m, EventCount = 1 });
        result.Value[1].Should().BeEquivalentTo(new { Revenue = 0m, Costs = 0m, Net = 0m, EventCount = 0 });
        result.Value[2].Should().BeEquivalentTo(new { Revenue = 50m, Costs = 0m, Net = 50m, EventCount = 1 });
        result.Value.Should().OnlyContain(b => b.PeriodStart.Kind == DateTimeKind.Utc);
    }

    [Fact]
    public async Task Event_at_local_midnight_belongs_to_the_day_that_starts_there()
    {
        SetupRows(
            new TransactionTotalsRow(Utc(2026, 1, 1, 22, 59), null, false, 1m, 0m, 0m), // 23:59 local, 1 Jan
            new TransactionTotalsRow(Utc(2026, 1, 1, 23), null, false, 2m, 0m, 0m));    // 00:00 local, 2 Jan

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2025, 12, 31, 23), Utc(2026, 1, 2, 23), "day", Belgrade, []),
            CancellationToken.None);

        result.Value.Should().HaveCount(2);
        result.Value[0].Revenue.Should().Be(1m);
        result.Value[1].Revenue.Should().Be(2m);
    }

    [Fact]
    public async Task Day_buckets_follow_the_dst_change_in_belgrade()
    {
        // DST starts 29 Mar 2026: local midnight is 23:00 UTC before, 22:00 UTC after.
        SetupRows(
            new TransactionTotalsRow(Utc(2026, 3, 29, 21, 30), null, false, 1m, 0m, 0m), // 23:30 local (CEST), 29 Mar
            new TransactionTotalsRow(Utc(2026, 3, 29, 22, 30), null, false, 2m, 0m, 0m)); // 00:30 local, 30 Mar

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2026, 3, 28, 23), Utc(2026, 3, 30, 22), "day", Belgrade, []),
            CancellationToken.None);

        result.Value.Select(b => b.PeriodStart).Should().Equal(Utc(2026, 3, 28, 23), Utc(2026, 3, 29, 22));
        result.Value[0].Revenue.Should().Be(1m);
        result.Value[1].Revenue.Should().Be(2m);
    }

    [Fact]
    public async Task Event_in_an_ambiguous_midnight_hour_gets_its_own_bucket_instead_of_failing()
    {
        // The Azores fall back 01:00 -> 00:00 on 25 Oct 2026, so local 00:00 exists twice (00:00Z and 01:00Z).
        // The day bucket starts at the later one, after `to`, yet the event at 00:30Z is local 25 Oct.
        SetupRows(new TransactionTotalsRow(Utc(2026, 10, 25, 0, 30), null, false, 5m, 0m, 0m));

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2026, 10, 24), Utc(2026, 10, 25, 0, 45), "day", "Atlantic/Azores", []),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().HaveCount(2);
        result.Value[1].Revenue.Should().Be(5m);
    }

    [Fact]
    public async Task Week_buckets_start_on_monday()
    {
        // 1 Jan 2026 is a Thursday — its week starts Monday 29 Dec 2025 (local), 28 Dec 23:00 UTC.
        SetupRows(new TransactionTotalsRow(Utc(2026, 1, 5, 9), null, false, 10m, 0m, 0m)); // Monday 5 Jan

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2025, 12, 31, 23), Utc(2026, 1, 11, 23), "week", Belgrade, []),
            CancellationToken.None);

        result.Value.Select(b => b.PeriodStart).Should().Equal(Utc(2025, 12, 28, 23), Utc(2026, 1, 4, 23));
        result.Value[0].EventCount.Should().Be(0);
        result.Value[1].EventCount.Should().Be(1);
    }

    [Fact]
    public async Task Month_buckets_cross_the_dst_change()
    {
        SetupRows(new TransactionTotalsRow(Utc(2026, 4, 15), null, false, 10m, 0m, 0m));

        var result = await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2026, 2, 28, 23), Utc(2026, 4, 30, 22), "month", Belgrade, []),
            CancellationToken.None);

        result.Value.Select(b => b.PeriodStart).Should().Equal(Utc(2026, 2, 28, 23), Utc(2026, 3, 31, 22));
        result.Value[1].Revenue.Should().Be(10m);
    }

    [Fact]
    public async Task Handle_parses_types_case_insensitively_and_passes_them_to_the_repository()
    {
        SetupRows();

        await _handler.Handle(
            new GetEventsTimeseriesQuery(TenantId, Utc(2025, 12, 31, 23), Utc(2026, 1, 3, 23), "day", Belgrade, ["sale"]),
            CancellationToken.None);

        _transactions.Verify(t => t.GetTotalsAsync(
            TenantId, It.IsAny<DateTime>(), It.IsAny<DateTime>(),
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.SequenceEqual(new[] { TransactionType.Sale })),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
