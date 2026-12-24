using Business.Application.UseCases.GetTransactions;
using FluentValidation.TestHelper;

namespace Business.Tests.Application.UseCases.GetTransactions;

public class GetTransactionsQueryValidatorTests
{
    private static readonly DateTime From = new(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    private readonly GetTransactionsQueryValidator _validator = new();

    private static GetTransactionsQuery Query(DateTime? from = null, DateTime? to = null, string? status = null, params string[] types) =>
        new(Guid.NewGuid(), 1, 20, null, from, to, status, types, null);

    [Fact]
    public void Query_without_filters_has_no_errors() =>
        _validator.TestValidate(Query()).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void A_single_bound_is_allowed() =>
        _validator.TestValidate(Query(from: From)).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void To_equal_to_from_is_rejected() =>
        _validator.TestValidate(Query(From, From)).ShouldHaveValidationErrorFor(x => x.To);

    [Theory]
    [InlineData("Pending")]
    [InlineData("inprogress")]
    [InlineData("FINISHED")]
    [InlineData("canceled")]
    public void Status_names_are_case_insensitive(string status) =>
        _validator.TestValidate(Query(status: status)).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("")]
    [InlineData("Upcoming")]
    [InlineData("1")]
    public void Unknown_status_is_rejected(string status) =>
        _validator.TestValidate(Query(status: status)).ShouldHaveValidationErrorFor(x => x.Status);

    [Fact]
    public void Types_are_case_insensitive() =>
        _validator.TestValidate(Query(types: ["rental", "SALE"])).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("")]
    [InlineData("Event")]
    [InlineData("Rental,Sale")]
    public void Unknown_type_is_rejected(string type) =>
        _validator.TestValidate(Query(types: [type])).ShouldHaveAnyValidationError();
}
