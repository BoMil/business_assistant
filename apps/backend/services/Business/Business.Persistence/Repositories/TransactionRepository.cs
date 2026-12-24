using Business.Application.Repositories;
using Business.Domain.Entities;
using Business.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Business.Persistence.Repositories;

internal sealed class TransactionRepository(BusinessDbContext context) : ITransactionRepository
{
    public Task<Transaction?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken cancellationToken = default) =>
        context.Transactions
            .Include(t => t.Assets)
            .Include(t => t.Costs)
            .FirstOrDefaultAsync(t => t.Id == id && t.TenantId == tenantId, cancellationToken);

    public Task<List<Transaction>> GetByClientAsync(Guid clientId, Guid tenantId, CancellationToken cancellationToken = default) =>
        context.Transactions
            .Include(t => t.Assets)
            .Include(t => t.Costs)
            .Where(t => t.TenantId == tenantId && t.ClientId == clientId)
            .ToListAsync(cancellationToken);

    public async Task<(List<Transaction> Items, int TotalCount)> GetPagedAsync(
        Guid tenantId, int page, int pageSize, string? searchTerm,
        DateTime? from, DateTime? to, TransactionStatus? status, IReadOnlyCollection<TransactionType> types, Guid? clientId,
        CancellationToken cancellationToken = default)
    {
        var query = context.Transactions
            .Include(t => t.Assets)
            .Include(t => t.Costs)
            .Where(t => t.TenantId == tenantId);

        if (!string.IsNullOrWhiteSpace(searchTerm))
        {
            query = query.Where(t =>
                t.Title.Contains(searchTerm) ||
                (t.Location != null && t.Location.Address.Contains(searchTerm)));
        }

        var now = DateTime.UtcNow;
        if (from is not null)
            query = query.Where(t => t.From != null && t.From >= from);
        if (to is not null)
            query = query.Where(t => t.From != null && t.From < to);
        if (status is not null)
            query = query.Where(Transaction.HasStatus(status.Value, now));
        if (types.Count > 0)
            query = query.Where(t => types.Contains(t.Type));
        if (clientId is not null)
            query = query.Where(t => t.ClientId == clientId);

        var totalCount = await query.CountAsync(cancellationToken);

        // Two-tier default sort: active (Pending/InProgress) events on top, ascending by From
        // (soonest-upcoming/already-started first); Finished/Canceled events below, descending
        // by To (most-recently-finished first). The null-padded ThenBy keys let each tier's
        // ordering compose without disturbing the other (they're null for rows outside that tier).
        var items = await query
            .OrderBy(t => t.IsCancelled || (t.To.HasValue && t.To < now) ? 1 : 0)
            .ThenBy(t => t.IsCancelled || (t.To.HasValue && t.To < now) ? (DateTime?)null : t.From)
            .ThenByDescending(t => t.IsCancelled || (t.To.HasValue && t.To < now) ? t.To : (DateTime?)null)
            .ThenByDescending(t => t.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync(cancellationToken);

        return (items, totalCount);
    }

    public Task<List<Transaction>> GetByDateRangeAsync(
        Guid tenantId, DateTime from, DateTime to, CancellationToken cancellationToken = default) =>
        context.Transactions
            .Include(t => t.Assets)
            .Include(t => t.Costs)
            .Where(t => t.TenantId == tenantId && t.From != null && t.To != null)
            .Where(t => t.From <= to && t.To >= from)
            .ToListAsync(cancellationToken);

    public async Task AddAsync(Transaction transaction, CancellationToken cancellationToken = default) =>
        await context.Transactions.AddAsync(transaction, cancellationToken);

    public void Remove(Transaction transaction) => context.Transactions.Remove(transaction);

    public void TrackNewChildren(Transaction transaction)
    {
        context.TransactionAssets.AddRange(transaction.Assets);
        context.TransactionCosts.AddRange(transaction.Costs);
    }

    public Task<int> GetReservedQuantityAsync(Guid assetId, DateTime from, DateTime to, Guid? excludeTransactionId, CancellationToken cancellationToken = default)
    {
        // Standard interval-overlap check: two ranges [From,To] and [from,to] overlap
        // whenever From <= to && To >= from.
        var query = context.Transactions
            .Where(t => t.Type == TransactionType.Rental && !t.IsCancelled && t.From != null && t.To != null)
            .Where(t => t.From <= to && t.To >= from);

        if (excludeTransactionId is not null)
            query = query.Where(t => t.Id != excludeTransactionId);

        return query
            .SelectMany(t => t.Assets)
            .Where(asset => asset.AssetId == assetId)
            .SumAsync(asset => (int?)asset.Quantity, cancellationToken)
            .ContinueWith(t => t.Result ?? 0, cancellationToken);
    }

    public Task<List<TransactionTotalsRow>> GetTotalsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default) =>
        InPeriod(tenantId, from, to, types)
            .Select(t => new TransactionTotalsRow(
                t.From!.Value,
                t.To,
                t.IsCancelled,
                t.Assets.Sum(a => (decimal?)(a.Quantity * a.Price)) ?? 0m,
                t.Costs.Where(c => c.IsIncludedInTotalCost).Sum(c => (decimal?)c.Cost) ?? 0m,
                t.Costs.Sum(c => (decimal?)c.Cost) ?? 0m))
            .ToListAsync(cancellationToken);

    public Task<List<AssetTotalsRow>> GetAssetTotalsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default)
    {
        var totals = InPeriod(tenantId, from, to, types)
            .Where(t => !t.IsCancelled)
            .SelectMany(t => t.Assets)
            .GroupBy(a => a.AssetId)
            .Select(g => new
            {
                AssetId = g.Key,
                EventCount = g.Select(a => a.TransactionId).Distinct().Count(),
                Quantity = g.Sum(a => a.Quantity),
                Revenue = g.Sum(a => a.Quantity * a.Price)
            });

        return totals
            .Join(context.Assets.Where(a => a.TenantId == tenantId), t => t.AssetId, a => a.Id, (t, a) => new AssetTotalsRow(
                a.Id,
                a.Name,
                a.CategoryId,
                a.Category != null ? a.Category.Name : null,
                t.EventCount,
                t.Quantity,
                t.Revenue))
            .ToListAsync(cancellationToken);
    }

    public Task<List<TransactionStatisticsRow>> GetStatisticsRowsAsync(
        Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types, CancellationToken cancellationToken = default) =>
        InPeriod(tenantId, from, to, types)
            .OrderByDescending(t => t.From)
            .ThenByDescending(t => t.Id)
            .Select(t => new TransactionStatisticsRow(
                t.Id,
                t.Title,
                t.Type,
                t.From!.Value,
                t.To,
                t.IsCancelled,
                t.ClientId,
                context.Clients.Where(c => c.Id == t.ClientId && c.TenantId == tenantId).Select(c => c.Name).FirstOrDefault(),
                t.Assets.Sum(a => (decimal?)(a.Quantity * a.Price)) ?? 0m,
                t.Costs.Select(c => new TransactionCostRow(c.Title, c.Cost, c.IsIncludedInTotalCost)).ToList()))
            .ToListAsync(cancellationToken);

    public Task<List<TransactionType>> GetTypesAsync(Guid tenantId, CancellationToken cancellationToken = default) =>
        context.Transactions
            .Where(t => t.TenantId == tenantId && !t.IsCancelled && t.From != null)
            .Select(t => t.Type)
            .Distinct()
            .OrderBy(t => t)
            .ToListAsync(cancellationToken);

    // Statistics period rule: from <= From < to (From == null never matches); an empty types list means every type.
    private IQueryable<Transaction> InPeriod(Guid tenantId, DateTime from, DateTime to, IReadOnlyCollection<TransactionType> types)
    {
        var query = context.Transactions.Where(t => t.TenantId == tenantId && t.From != null && t.From >= from && t.From < to);
        return types.Count == 0 ? query : query.Where(t => types.Contains(t.Type));
    }
}
