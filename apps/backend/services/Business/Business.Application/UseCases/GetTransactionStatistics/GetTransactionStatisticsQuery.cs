using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using FluentValidation;
using Shared.Application.RequestTypes;

namespace Business.Application.UseCases.GetTransactionStatistics;

/// <summary><paramref name="Types"/> are TransactionType names (any casing — strings because minimal API enum binding is case-sensitive); empty means every type.</summary>
public record GetTransactionStatisticsQuery(Guid TenantId, DateTime From, DateTime To, IReadOnlyList<string> Types) : IQuery<Result<TransactionsStatisticsDto>>;

public sealed class GetTransactionStatisticsQueryValidator : AbstractValidator<GetTransactionStatisticsQuery>
{
    public GetTransactionStatisticsQueryValidator()
    {
        RuleFor(x => x.From).GreaterThanOrEqualTo(StatisticsPeriod.MinFrom).WithMessage("From must not be before 2000-01-01");
        RuleFor(x => x.To).LessThanOrEqualTo(StatisticsPeriod.MaxTo).WithMessage("To must not be after 2100-01-01");
        RuleFor(x => x.To).GreaterThan(x => x.From).WithMessage("To must be after From");
        RuleFor(x => x).Must(x => x.To - x.From <= TimeSpan.FromDays(5 * 366)).WithMessage("The period must not be longer than 5 years");
        RuleForEach(x => x.Types)
            .Must(t => Enum.GetNames<TransactionType>().Contains(t, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Types must be Rental, Sale, Consumption or Production");
    }
}
