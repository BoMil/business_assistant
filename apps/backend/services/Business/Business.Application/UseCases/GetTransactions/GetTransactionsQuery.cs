using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using FluentValidation;
using Shared.Application.RequestTypes;

namespace Business.Application.UseCases.GetTransactions;

/// <summary>
/// <paramref name="Status"/> is a TransactionStatus name and <paramref name="Types"/> are TransactionType names (any casing —
/// strings because minimal API enum binding is case-sensitive); null status / empty types mean no filter.
/// </summary>
public record GetTransactionsQuery(
    Guid TenantId, int Page, int PageSize, string? SearchTerm,
    DateTime? From, DateTime? To, string? Status, IReadOnlyList<string> Types, Guid? ClientId)
    : IQuery<Result<PagedResult<TransactionDto>>>;

public sealed class GetTransactionsQueryValidator : AbstractValidator<GetTransactionsQuery>
{
    public GetTransactionsQueryValidator()
    {
        RuleFor(x => x.To).GreaterThan(x => x.From).When(x => x.From is not null && x.To is not null).WithMessage("To must be after From");
        RuleFor(x => x.Status)
            .Must(s => Enum.GetNames<TransactionStatus>().Contains(s, StringComparer.OrdinalIgnoreCase))
            .When(x => x.Status is not null)
            .WithMessage("Status must be Pending, InProgress, Finished or Canceled");
        RuleForEach(x => x.Types)
            .Must(t => Enum.GetNames<TransactionType>().Contains(t, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Types must be Rental, Sale, Consumption or Production");
    }
}
