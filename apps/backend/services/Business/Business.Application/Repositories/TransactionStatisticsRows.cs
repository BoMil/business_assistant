using Business.Domain.Enums;

namespace Business.Application.Repositories;

/// <summary>
/// One transaction with its money already summed in SQL. <see cref="From"/> is the UTC
/// instant the transaction belongs to a period by; <see cref="To"/> decides whether it is finished;
/// <see cref="AssetsTotal"/> is Σ Quantity × Price, <see cref="IncludedCostsTotal"/> is Σ costs with
/// IsIncludedInTotalCost, <see cref="AllCostsTotal"/> is Σ of every cost. Cancelled transactions are
/// returned too, so callers can count them.
/// </summary>
public record TransactionTotalsRow(DateTime From, DateTime? To, bool IsCancelled, decimal AssetsTotal, decimal IncludedCostsTotal, decimal AllCostsTotal);

/// <summary>
/// Per-asset totals over the non-cancelled transactions of a period, summed in SQL. <see cref="EventCount"/>
/// is the number of distinct transactions the asset appears in, <see cref="Revenue"/> is Σ Quantity × Price.
/// </summary>
public record AssetTotalsRow(Guid AssetId, string Name, Guid? CategoryId, string? CategoryName, int EventCount, int Quantity, decimal Revenue);

/// <summary>
/// One transaction of a period for the statistics table. <see cref="ClientName"/> is null when there is no client
/// or the client is not the tenant's own; <see cref="AssetsTotal"/> is Σ Quantity × Price, summed in SQL.
/// </summary>
public record TransactionStatisticsRow(
    Guid Id, string Title, TransactionType Type, DateTime From, DateTime? To, bool IsCancelled,
    Guid? ClientId, string? ClientName, decimal AssetsTotal, List<TransactionCostRow> Costs);

public record TransactionCostRow(string Title, decimal Cost, bool IsIncludedInTotalCost);
