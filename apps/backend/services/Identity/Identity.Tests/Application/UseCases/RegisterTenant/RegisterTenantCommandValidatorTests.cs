using FluentValidation.TestHelper;
using Identity.Application.UseCases.RegisterTenant;
using Identity.Domain.Enums;

namespace Identity.Tests.Application.UseCases.RegisterTenant;

public class RegisterTenantCommandValidatorTests
{
    private readonly RegisterTenantCommandValidator _validator = new();

    private static RegisterTenantCommand Command(string color = "#1A237E") =>
        new("Acme", "acme", color, color, color, TenantType.Rental,
            "Ana", "Example", "owner@example.com", "+10000000000", "Password1!");

    [Fact]
    public void Valid_command_has_no_errors() =>
        _validator.TestValidate(Command()).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("FF1A237E")]
    [InlineData("1A237E")]
    [InlineData("#FF1A237E")]
    public void Non_hex_colors_are_rejected(string color)
    {
        var result = _validator.TestValidate(Command(color));

        result.ShouldHaveValidationErrorFor(x => x.PrimaryColor).WithErrorMessage("PrimaryColor must be a hex color like #1A237E");
        result.ShouldHaveValidationErrorFor(x => x.AccentColor).WithErrorMessage("AccentColor must be a hex color like #00BCD4");
        result.ShouldHaveValidationErrorFor(x => x.ErrorColor).WithErrorMessage("ErrorColor must be a hex color like #EB2E25");
    }

    [Fact]
    public void Strings_longer_than_their_column_are_rejected()
    {
        var command = Command() with
        {
            TenantName = new string('a', 201),
            Slug = new string('a', 101),
            OwnerFirstName = new string('a', 101),
            OwnerLastName = new string('a', 101),
            OwnerEmail = new string('a', 189) + "@example.com",
            OwnerPhoneNumber = new string('1', 21),
        };

        var result = _validator.TestValidate(command);

        result.ShouldHaveValidationErrorFor(x => x.TenantName);
        result.ShouldHaveValidationErrorFor(x => x.Slug);
        result.ShouldHaveValidationErrorFor(x => x.OwnerFirstName);
        result.ShouldHaveValidationErrorFor(x => x.OwnerLastName);
        result.ShouldHaveValidationErrorFor(x => x.OwnerEmail);
        result.ShouldHaveValidationErrorFor(x => x.OwnerPhoneNumber);
    }

    [Theory]
    [InlineData("")]
    [InlineData("eur")]
    [InlineData("EU")]
    [InlineData("EURO")]
    [InlineData(null)]
    public void Invalid_currency_is_rejected(string? currency) =>
        _validator.TestValidate(Command() with { Currency = currency! }).ShouldHaveValidationErrorFor(x => x.Currency);
}
