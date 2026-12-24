using Business.Application.UseCases.GetEventsTimeseries;
using FluentValidation.TestHelper;

namespace Business.Tests.Application.UseCases.GetEventsTimeseries;

public class GetEventsTimeseriesQueryValidatorTests
{
    private static readonly DateTime From = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private readonly GetEventsTimeseriesQueryValidator _validator = new();

    private static GetEventsTimeseriesQuery Query(string timeZone = "Europe/Belgrade", string groupBy = "day") =>
        new(Guid.NewGuid(), From, From.AddMonths(1), groupBy, timeZone, []);

    [Fact]
    public void Valid_query_has_no_errors() =>
        _validator.TestValidate(Query()).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("")]
    [InlineData("Not/AZone")]
    public void Unknown_time_zone_is_rejected(string timeZone) =>
        _validator.TestValidate(Query(timeZone: timeZone)).ShouldHaveValidationErrorFor(x => x.TimeZone);

    [Theory]
    [InlineData("Week")]
    [InlineData("month")]
    public void GroupBy_is_case_insensitive(string groupBy) =>
        _validator.TestValidate(Query(groupBy: groupBy)).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("")]
    [InlineData("year")]
    [InlineData("1")]
    public void Unknown_groupBy_is_rejected(string groupBy) =>
        _validator.TestValidate(Query(groupBy: groupBy)).ShouldHaveValidationErrorFor(x => x.GroupBy);

    [Fact]
    public void To_before_from_is_rejected() =>
        _validator.TestValidate(new GetEventsTimeseriesQuery(Guid.NewGuid(), From, From.AddDays(-1), "day", "Europe/Belgrade", []))
            .ShouldHaveValidationErrorFor(x => x.To);
}
