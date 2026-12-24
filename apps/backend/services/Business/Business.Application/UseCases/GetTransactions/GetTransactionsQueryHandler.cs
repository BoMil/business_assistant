using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetTransactions;

internal sealed class GetTransactionsQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetTransactionsQuery, Result<PagedResult<TransactionDto>>>
{
    public async Task<Result<PagedResult<TransactionDto>>> Handle(GetTransactionsQuery request, CancellationToken cancellationToken)
    {
        var page = Math.Max(1, request.Page);
        var pageSize = Math.Clamp(request.PageSize, 1, 100);

        var status = request.Status is null ? (TransactionStatus?)null : Enum.Parse<TransactionStatus>(request.Status, ignoreCase: true);
        var types = request.Types.Select(t => Enum.Parse<TransactionType>(t, ignoreCase: true)).ToList();

        var (transactions, totalCount) = await unitOfWork.Transactions.GetPagedAsync(
            request.TenantId, page, pageSize, request.SearchTerm,
            request.From is null ? null : StatisticsPeriod.ToUtc(request.From.Value),
            request.To is null ? null : StatisticsPeriod.ToUtc(request.To.Value),
            status, types, request.ClientId, cancellationToken);
        var now = DateTime.UtcNow;

        var dtos = new List<TransactionDto>();
        foreach (var transaction in transactions)
            dtos.Add(await TransactionMapper.ToDtoAsync(transaction, unitOfWork.Assets, unitOfWork.Clients, request.TenantId, now, cancellationToken));

        return Result.Ok(PagedResult<TransactionDto>.Create(dtos, page, pageSize, totalCount));
    }
}
