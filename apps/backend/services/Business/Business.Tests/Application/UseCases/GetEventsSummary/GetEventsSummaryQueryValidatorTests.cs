using Business.Application.UseCases.GetEventsSummary;
using FluentValidation.TestHelper;

namespace Business.Tests.Application.UseCases.GetEventsSummary;

public class GetEventsSummaryQueryValidatorTests
{
    private static readonly DateTime From = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private readonly GetEventsSummaryQueryValidator _validator = new();

    [Fact]
    public void Valid_period_has_no_errors() =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), From, From.AddMonths(1), [])).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void To_equal_to_from_is_rejected() =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), From, From, [])).ShouldHaveValidationErrorFor(x => x.To);

    [Fact]
    public void From_before_2000_is_rejected() =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), new DateTime(1999, 12, 31), new DateTime(2000, 1, 2), []))
            .ShouldHaveValidationErrorFor(x => x.From);

    [Fact]
    public void To_after_2100_is_rejected() =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), new DateTime(2099, 12, 1), new DateTime(2100, 1, 2), []))
            .ShouldHaveValidationErrorFor(x => x.To);

    [Fact]
    public void Period_longer_than_five_years_is_rejected() =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), From, From.AddYears(6), [])).ShouldHaveAnyValidationError();

    [Theory]
    [InlineData("Rental")]
    [InlineData("sale")]
    [InlineData("PRODUCTION")]
    public void Known_types_in_any_casing_are_accepted(string type) =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), From, From.AddMonths(1), [type])).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("Event")]
    [InlineData("")]
    [InlineData("1")]
    public void Unknown_type_is_rejected(string type) =>
        _validator.TestValidate(new GetEventsSummaryQuery(Guid.NewGuid(), From, From.AddMonths(1), ["Rental", type])).ShouldHaveAnyValidationError();
}
