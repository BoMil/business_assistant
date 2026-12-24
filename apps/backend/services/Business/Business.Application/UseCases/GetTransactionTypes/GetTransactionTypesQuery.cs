using Business.Domain.Enums;
using FluentResults;
using Shared.Application.RequestTypes;

namespace Business.Application.UseCases.GetTransactionTypes;

public record GetTransactionTypesQuery(Guid TenantId) : IQuery<Result<List<TransactionType>>>;
