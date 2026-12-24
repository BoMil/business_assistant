using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Domain.Entities;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetTransactionStatistics;

internal sealed class GetTransactionStatisticsQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetTransactionStatisticsQuery, Result<TransactionsStatisticsDto>>
{
    public async Task<Result<TransactionsStatisticsDto>> Handle(GetTransactionStatisticsQuery request, CancellationToken cancellationToken)
    {
        var types = request.Types.Select(t => Enum.Parse<TransactionType>(t, ignoreCase: true)).ToList();
        var rows = await unitOfWork.Transactions.GetStatisticsRowsAsync(
            request.TenantId, StatisticsPeriod.ToUtc(request.From), StatisticsPeriod.ToUtc(request.To), types, cancellationToken);
        var now = DateTime.UtcNow;

        var items = rows.Select(r =>
        {
            var revenue = r.AssetsTotal + r.Costs.Where(c => c.IsIncludedInTotalCost).Sum(c => c.Cost);
            var costsTotal = r.Costs.Sum(c => c.Cost);
            // EF drops DateTimeKind on the SQL Server round-trip; From/To are stored as UTC.
            var from = DateTime.SpecifyKind(r.From, DateTimeKind.Utc);
            var to = r.To.HasValue ? DateTime.SpecifyKind(r.To.Value, DateTimeKind.Utc) : (DateTime?)null;

            return new TransactionStatisticsDto(
                r.Id, r.Title, r.Type, from, to, Transaction.GetStatus(r.IsCancelled, from, to, now),
                r.ClientId, r.ClientName, r.AssetsTotal,
                r.Costs.Select(c => new TransactionStatisticsCostDto(c.Title, c.Cost, c.IsIncludedInTotalCost)).ToList(),
                revenue, costsTotal, revenue - costsTotal);
        }).ToList();

        return Result.Ok(new TransactionsStatisticsDto(items));
    }
}
