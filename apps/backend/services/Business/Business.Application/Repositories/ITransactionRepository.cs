using Business.Domain.Entities;
using Business.Domain.Enums;

namespace Business.Application.Repositories;

public interface ITransactionRepository
{
    Task<Transaction?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken cancellationToken = default);
    Task<List<Transaction>> GetByClientAsync(Guid clientId, Guid tenantId, CancellationToken cancellationToken = default);

    /// <summary>
    /// Page of transactions ordered most-recent-first (by From date), optionally filtered by
    /// <paramref name="searchTerm"/> matching Title or the owned Location's Address (case
    /// insensitive — translated to SQL LIKE/Contains by EF). Used by GetTransactions for the
    /// mobile Events list's pagination + search.
    /// Optional filters (web events table): <paramref name="from"/> &lt;= From &lt; <paramref name="to"/> (each bound
    /// on its own; From == null never matches a bound), <paramref name="status"/> as computed by Transaction.GetStatus
    /// against now, <paramref name="types"/> (empty means every type) and <paramref name="clientId"/>.
    /// </summary>
    Task<(List<Transaction> Items, int TotalCount)> GetPagedAsync(
        Guid tenantId, int page, int pageSize, string? searchTerm,
        DateTime? from, DateTime? to, TransactionStatus? status, IReadOnlyCollection<TransactionType> types, Guid? clientId,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// All transactions (no paging) whose [From,To] range overlaps [<paramref name="from"/>,
    /// <paramref name="to"/>] — same overlap check as <see cref="GetReservedQuantityAsync"/>.
    /// Used by GetTransactionsByDateRange for the mobile Events calendar view (one fetch per
    /// visible month).
    /// </summary>
    Task<List<Transaction>> GetByDateRangeAsync(
        Guid tenantId, DateTime from, DateTime to, CancellationToken cancellationToken = default);

    Task AddAsync(Transaction transaction, CancellationToken cancellationToken = default);
    void Remove(Transaction transaction);

    /// <summary>
    /// Explicitly marks a Transaction's current Assets/Costs as Added. Needed after an Update
    /// handler's Clear+re-Add replacement of these collections: since the child entities already
    /// have their (client-generated Guid) key set, EF Core's change detection can't tell them apart
    /// from existing rows when it discovers them via navigation fixup, and defaults to Modified —
    /// generating an UPDATE against a row that doesn't exist yet. Create doesn't need this because
    /// AddAsync's own Add() call already cascades Added to the whole graph unconditionally.
    /// </summary>
    void TrackNewChildren(Transaction transaction);

    /// <summary>
    /// Sum of quantities already reserved for <paramref name="assetId"/> across active
    /// (non-cancelled) Rental transactions whose [From,To] range overlaps [<paramref name="from"/>,
    /// <paramref name="to"/>]. Pass <paramref name="excludeTransactionId"/> when updating an
    /// existing transaction so it doesn't count its own previous reservation against itself.
    /// Used by CreateTransaction/UpdateTransaction to check stock availability before confirming.
    /// </summary>
    Task<int> GetReservedQuantityAsync(Guid assetId, DateTime from, DateTime to, Guid? excludeTransactionId, CancellationToken cancellationToken = default);

    /// <summary>
    /// One row per transaction with <c>from &lt;= From &lt; to</c> (From == null never matches), money
    /// summed in SQL. Includes cancelled transactions. An empty <paramref name="types"/> means every type.
    /// Used by the statistics queries.
    /// </summary>
    Task<List<TransactionTotalsRow>> GetTotalsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default);

    /// <summary>
    /// Per-asset totals over non-cancelled transactions with <c>from &lt;= From &lt; to</c>, including
    /// inactive (soft-deleted) assets. An empty <paramref name="types"/> means every type. Used by GetAssetStatistics.
    /// </summary>
    Task<List<AssetTotalsRow>> GetAssetTotalsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default);

    /// <summary>
    /// Every transaction (cancelled included) with <c>from &lt;= From &lt; to</c>, ordered by From descending, with its
    /// costs and client name, in one query. An empty <paramref name="types"/> means every type. Used by GetTransactionStatistics.
    /// </summary>
    Task<List<TransactionStatisticsRow>> GetStatisticsRowsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default);

    /// <summary>
    /// Distinct types of the tenant's non-cancelled transactions with a From date, across all time,
    /// sorted by enum value. Used by GetTransactionTypes (web shows the type filter only when there is more than one).
    /// </summary>
    Task<List<TransactionType>> GetTypesAsync(Guid tenantId, CancellationToken cancellationToken = default);
}
