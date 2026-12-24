using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using FluentValidation;
using Shared.Application.RequestTypes;

namespace Business.Application.UseCases.GetEventsTimeseries;

public enum StatisticsGroupBy
{
    Day,
    Week,
    Month
}

/// <summary>
/// <paramref name="GroupBy"/> is "day", "week" or "month" (any casing — a string because minimal API enum binding is
/// case-sensitive). <paramref name="TimeZone"/> is an IANA name (e.g. "Europe/Belgrade") — buckets are calendar
/// days/weeks/months in that zone. <paramref name="Types"/> are TransactionType names (any casing); empty means every type.
/// </summary>
public record GetEventsTimeseriesQuery(Guid TenantId, DateTime From, DateTime To, string GroupBy, string TimeZone, IReadOnlyList<string> Types)
    : IQuery<Result<List<EventsTimeseriesBucketDto>>>;

public sealed class GetEventsTimeseriesQueryValidator : AbstractValidator<GetEventsTimeseriesQuery>
{
    public GetEventsTimeseriesQueryValidator()
    {
        RuleFor(x => x.From).GreaterThanOrEqualTo(StatisticsPeriod.MinFrom).WithMessage("From must not be before 2000-01-01");
        RuleFor(x => x.To).LessThanOrEqualTo(StatisticsPeriod.MaxTo).WithMessage("To must not be after 2100-01-01");
        RuleFor(x => x.To).GreaterThan(x => x.From).WithMessage("To must be after From");
        RuleFor(x => x).Must(x => x.To - x.From <= TimeSpan.FromDays(5 * 366)).WithMessage("The period must not be longer than 5 years");
        RuleForEach(x => x.Types)
            .Must(t => Enum.GetNames<TransactionType>().Contains(t, StringComparer.OrdinalIgnoreCase))
            .WithMessage("Types must be Rental, Sale, Consumption or Production");
        RuleFor(x => x.GroupBy)
            .Must(g => Enum.GetNames<StatisticsGroupBy>().Contains(g, StringComparer.OrdinalIgnoreCase))
            .WithMessage("GroupBy must be day, week or month");
        RuleFor(x => x.TimeZone)
            .Must(tz => !string.IsNullOrWhiteSpace(tz) && TimeZoneInfo.TryFindSystemTimeZoneById(tz, out _))
            .WithMessage("TimeZone must be a valid IANA time zone name");
    }
}
