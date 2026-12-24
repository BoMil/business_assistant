using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Domain.Entities;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetEventsSummary;

internal sealed class GetEventsSummaryQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetEventsSummaryQuery, Result<EventsSummaryDto>>
{
    public async Task<Result<EventsSummaryDto>> Handle(GetEventsSummaryQuery request, CancellationToken cancellationToken)
    {
        var from = StatisticsPeriod.ToUtc(request.From);
        var to = StatisticsPeriod.ToUtc(request.To);
        var previousFrom = from - (to - from);
        var types = request.Types.Select(t => Enum.Parse<TransactionType>(t, ignoreCase: true)).ToList();
        var now = DateTime.UtcNow;

        var current = Totals(await unitOfWork.Transactions.GetTotalsAsync(request.TenantId, from, to, types, cancellationToken), now);
        var previous = Totals(await unitOfWork.Transactions.GetTotalsAsync(request.TenantId, previousFrom, from, types, cancellationToken), now);

        return Result.Ok(new EventsSummaryDto(
            current.Revenue, current.Costs, current.Net, current.EventCount, current.CancelledCount,
            current.AssetsValue, current.IncludedCosts, current.NotIncludedCosts, current.Finished, previous));
    }

    private static EventsPeriodTotalsDto Totals(List<TransactionTotalsRow> rows, DateTime now)
    {
        var active = rows.Where(r => !r.IsCancelled).ToList();
        var revenue = active.Sum(r => r.AssetsTotal + r.IncludedCostsTotal);
        var costs = active.Sum(r => r.AllCostsTotal);
        var includedCosts = active.Sum(r => r.IncludedCostsTotal);

        var finished = active.Where(r => Transaction.GetStatus(r.IsCancelled, r.From, r.To, now) == TransactionStatus.Finished).ToList();
        var finishedRevenue = finished.Sum(r => r.AssetsTotal + r.IncludedCostsTotal);
        var finishedNet = finishedRevenue - finished.Sum(r => r.AllCostsTotal);

        return new EventsPeriodTotalsDto(
            revenue, costs, revenue - costs, active.Count, rows.Count - active.Count,
            active.Sum(r => r.AssetsTotal), includedCosts, costs - includedCosts,
            new FinishedTotalsDto(finished.Count, finishedRevenue, finishedNet));
    }
}
