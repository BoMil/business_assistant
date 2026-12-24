using Business.Domain.Enums;

namespace Business.Application.UseCases.Common;

/// <summary>
/// Money and counts for one period. Revenue = Σ Quantity × Price + Σ costs with IsIncludedInTotalCost
/// (what the client was charged); Costs = Σ all costs; Net = Revenue − Costs. AssetsValue = Σ Quantity × Price;
/// IncludedCosts / NotIncludedCosts = Σ costs with / without IsIncludedInTotalCost. Cancelled transactions are
/// left out of every amount and of EventCount, and only counted in CancelledCount.
/// </summary>
public record EventsPeriodTotalsDto(
    decimal Revenue, decimal Costs, decimal Net, int EventCount, int CancelledCount,
    decimal AssetsValue, decimal IncludedCosts, decimal NotIncludedCosts, FinishedTotalsDto Finished);

/// <summary>The non-cancelled transactions of the period that are already over (To before now — same rule as Transaction.GetStatus).</summary>
public record FinishedTotalsDto(int EventCount, decimal Revenue, decimal Net);

/// <summary>Totals for [from, to) plus <see cref="Previous"/>: the same-length period right before from.</summary>
public record EventsSummaryDto(
    decimal Revenue, decimal Costs, decimal Net, int EventCount, int CancelledCount,
    decimal AssetsValue, decimal IncludedCosts, decimal NotIncludedCosts, FinishedTotalsDto Finished,
    EventsPeriodTotalsDto Previous);

/// <summary>One day/week/month bucket. <see cref="PeriodStart"/> is the UTC instant the bucket starts at in the requested time zone.</summary>
public record EventsTimeseriesBucketDto(DateTime PeriodStart, decimal Revenue, decimal Costs, decimal Net, int EventCount);

/// <summary>Revenue here is Σ Quantity × Price only — costs are not split across assets.</summary>
public record AssetStatisticsDto(Guid AssetId, string Name, Guid? CategoryId, string? CategoryName, int EventCount, int Quantity, decimal Revenue);

/// <summary>Null <see cref="CategoryId"/> groups the assets that have no category.</summary>
public record CategoryStatisticsDto(Guid? CategoryId, string? CategoryName, decimal Revenue, int Quantity);

public record AssetsStatisticsDto(List<AssetStatisticsDto> Assets, List<CategoryStatisticsDto> Categories);

/// <summary>
/// One transaction of the period. From/To are UTC. Status is Transaction.GetStatus at request time (null for types
/// without a From/To range). Revenue = AssetsValue + Σ included costs, CostsTotal = Σ all costs, Net = Revenue − CostsTotal —
/// the same as TransactionDto's ChargedTotal / NetBalance. Cancelled transactions are returned with Status Canceled.
/// </summary>
public record TransactionStatisticsDto(
    Guid Id, string Title, TransactionType Type, DateTime From, DateTime? To, TransactionStatus? Status,
    Guid? ClientId, string? ClientName, decimal AssetsValue, List<TransactionStatisticsCostDto> Costs,
    decimal Revenue, decimal CostsTotal, decimal Net);

public record TransactionStatisticsCostDto(string Title, decimal Cost, bool IsIncludedInTotalCost);

public record TransactionsStatisticsDto(List<TransactionStatisticsDto> Items);
