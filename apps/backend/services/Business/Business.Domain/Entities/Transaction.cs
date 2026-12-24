using System.Linq.Expressions;
using Business.Domain.Enums;
using Business.Domain.ValueObjects;
using Shared.Domain.Common;

namespace Business.Domain.Entities;

/// <summary>
/// A generic "movement of one or more Assets" — deliberately not called "Event" because the
/// same shape serves multiple tenant types without new code:
///   - Rental tenant: <see cref="TransactionType.Rental"/> is the "Event" from the Rental UI —
///     From/To/Location/ClientId are all set, Assets are the products being rented out.
///   - Farming tenant (future): <see cref="TransactionType.Production"/> (egg collection) and
///     <see cref="TransactionType.Consumption"/> (feed usage) have no ClientId/To — they're
///     just a stock adjustment. <see cref="TransactionType.Sale"/> (selling produce) has a
///     ClientId but no To.
/// Every transaction has a date: <see cref="From"/> is the transaction's date for all types
/// (statistics place a transaction in a period by it), <see cref="To"/> is set only for types
/// that span time (Rental). From is still nullable in the schema; make it required for the
/// other types when they get built.
/// Stock-availability validation (does the Asset have enough free stock for the requested
/// date range) is NOT done here — it needs to compare against other transactions, so it lives
/// in the Application layer's CreateTransaction/UpdateTransaction handlers where a repository
/// is available.
/// </summary>
public class Transaction : Entity<Guid>
{
    public Guid TenantId { get; private set; }
    public TransactionType Type { get; private set; }
    public string Title { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public DateTime? From { get; private set; }
    public DateTime? To { get; private set; }
    public Location? Location { get; private set; }
    public Guid? ClientId { get; private set; }
    public bool IsCancelled { get; private set; }

    private readonly List<TransactionAsset> _assets = [];
    public IReadOnlyCollection<TransactionAsset> Assets => _assets;

    private readonly List<TransactionCost> _costs = [];
    public IReadOnlyCollection<TransactionCost> Costs => _costs;

    private Transaction() { }

    public static Transaction Create(
        Guid tenantId, TransactionType type, string title, string? description,
        DateTime? from, DateTime? to, Location? location, Guid? clientId)
    {
        return new Transaction
        {
            Id = Guid.NewGuid(),
            TenantId = tenantId,
            Type = type,
            Title = title,
            Description = description,
            From = from,
            To = to,
            Location = location,
            ClientId = clientId
        };
    }

    public void Update(string title, string? description, DateTime? from, DateTime? to, Location? location, Guid? clientId)
    {
        Title = title;
        Description = description;
        From = from;
        To = to;
        Location = location;
        ClientId = clientId;
    }

    public void AddAsset(Guid assetId, int quantity, decimal price) =>
        _assets.Add(TransactionAsset.Create(Id, assetId, quantity, price));

    public void ClearAssets() => _assets.Clear();

    public void AddCost(string title, decimal cost, bool isIncludedInTotalCost) =>
        _costs.Add(TransactionCost.Create(Id, title, cost, isIncludedInTotalCost));

    public void ClearCosts() => _costs.Clear();

    public void Cancel() => IsCancelled = true;

    /// <summary>
    /// Only meaningful for <see cref="TransactionType.Rental"/> (the only type with a From/To
    /// lifecycle) — returns null for instantaneous types (Sale/Consumption/Production).
    /// </summary>
    public TransactionStatus? GetStatus(DateTime now) => GetStatus(IsCancelled, From, To, now);

    /// <summary>Same rule as <see cref="GetStatus(DateTime)"/>, for callers that only have the projected fields (statistics).</summary>
    public static TransactionStatus? GetStatus(bool isCancelled, DateTime? from, DateTime? to, DateTime now)
    {
        if (isCancelled) return TransactionStatus.Canceled;
        if (from is null || to is null) return null;
        if (now < from) return TransactionStatus.Pending;
        if (now > to) return TransactionStatus.Finished;
        return TransactionStatus.InProgress;
    }

    /// <summary>EF-translatable form of <c>GetStatus(now) == status</c> (filtering lists in SQL); keep it in sync with <see cref="GetStatus(bool, DateTime?, DateTime?, DateTime)"/>.</summary>
    public static Expression<Func<Transaction, bool>> HasStatus(TransactionStatus status, DateTime now) => status switch
    {
        TransactionStatus.Canceled => t => t.IsCancelled,
        TransactionStatus.Pending => t => !t.IsCancelled && t.From != null && t.To != null && now < t.From,
        TransactionStatus.Finished => t => !t.IsCancelled && t.From != null && t.To != null && now >= t.From && now > t.To,
        TransactionStatus.InProgress => t => !t.IsCancelled && t.From != null && t.To != null && now >= t.From && now <= t.To,
        _ => throw new ArgumentOutOfRangeException(nameof(status))
    };
}
