using Business.Application.Repositories;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetTransactionTypes;

internal sealed class GetTransactionTypesQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetTransactionTypesQuery, Result<List<TransactionType>>>
{
    public async Task<Result<List<TransactionType>>> Handle(GetTransactionTypesQuery request, CancellationToken cancellationToken) =>
        Result.Ok(await unitOfWork.Transactions.GetTypesAsync(request.TenantId, cancellationToken));
}
