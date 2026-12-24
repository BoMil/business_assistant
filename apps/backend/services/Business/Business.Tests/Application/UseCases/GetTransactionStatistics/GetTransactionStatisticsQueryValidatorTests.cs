using Business.Application.UseCases.GetTransactionStatistics;
using FluentValidation.TestHelper;

namespace Business.Tests.Application.UseCases.GetTransactionStatistics;

public class GetTransactionStatisticsQueryValidatorTests
{
    private static readonly DateTime From = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private readonly GetTransactionStatisticsQueryValidator _validator = new();

    private static GetTransactionStatisticsQuery Query(params string[] types) => new(Guid.NewGuid(), From, From.AddMonths(1), types);

    [Fact]
    public void Valid_query_without_types_has_no_errors() =>
        _validator.TestValidate(Query()).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void Types_are_case_insensitive() =>
        _validator.TestValidate(Query("rental", "Sale", "CONSUMPTION")).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void Unknown_type_is_rejected() =>
        _validator.TestValidate(Query("Event")).ShouldHaveAnyValidationError();

    [Fact]
    public void To_equal_to_from_is_rejected() =>
        _validator.TestValidate(new GetTransactionStatisticsQuery(Guid.NewGuid(), From, From, [])).ShouldHaveValidationErrorFor(x => x.To);
}
