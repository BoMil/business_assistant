using FluentValidation.TestHelper;
using Identity.Application.UseCases.Common;
using Identity.Application.UseCases.UpdateTenant;

namespace Identity.Tests.Application.UseCases.UpdateTenant;

public class UpdateTenantCommandValidatorTests
{
    private readonly UpdateTenantCommandValidator _validator = new();

    private static UpdateTenantCommand Command(
        string name = "Acme", string primary = "#1A237E", string accent = "#00bcd4", string error = "#EB2E25", string currency = "EUR",
        string? logoUrl = null) =>
        new(Guid.NewGuid(), name, primary, accent, error, logoUrl, currency, new TenantModulesDto(true, true, true), new FeatureFlagsDto(true, true));

    [Fact]
    public void Valid_command_has_no_errors() =>
        _validator.TestValidate(Command()).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void Empty_name_is_rejected() =>
        _validator.TestValidate(Command(name: "")).ShouldHaveValidationErrorFor(x => x.Name);

    [Fact]
    public void Name_longer_than_200_is_rejected() =>
        _validator.TestValidate(Command(name: new string('a', 201))).ShouldHaveValidationErrorFor(x => x.Name);

    [Theory]
    [InlineData("")]
    [InlineData("1A237E")]
    [InlineData("#1A237")]
    [InlineData("#FF1A237E")]
    [InlineData("#GGGGGG")]
    public void Non_hex_colors_are_rejected(string color)
    {
        var result = _validator.TestValidate(Command(primary: color, accent: color, error: color));

        result.ShouldHaveValidationErrorFor(x => x.PrimaryColor);
        result.ShouldHaveValidationErrorFor(x => x.AccentColor);
        result.ShouldHaveValidationErrorFor(x => x.ErrorColor);
    }

    [Fact]
    public void Missing_colors_are_rejected()
    {
        var result = _validator.TestValidate(Command(primary: null!, accent: null!, error: null!));

        result.ShouldHaveValidationErrorFor(x => x.PrimaryColor);
        result.ShouldHaveValidationErrorFor(x => x.AccentColor);
        result.ShouldHaveValidationErrorFor(x => x.ErrorColor);
    }

    [Theory]
    [InlineData("")]
    [InlineData("eur")]
    [InlineData("EU")]
    [InlineData("EURO")]
    [InlineData(null)]
    public void Invalid_currency_is_rejected(string? currency) =>
        _validator.TestValidate(Command(currency: currency!)).ShouldHaveValidationErrorFor(x => x.Currency);

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("https://example.com/logo.png")]
    [InlineData("http://example.com/logo.png")]
    public void Empty_or_absolute_http_logo_url_is_accepted(string? logoUrl) =>
        _validator.TestValidate(Command(logoUrl: logoUrl)).ShouldNotHaveValidationErrorFor(x => x.LogoUrl);

    [Theory]
    [InlineData("logo.png")]
    [InlineData("/images/logo.png")]
    [InlineData("ftp://example.com/logo.png")]
    [InlineData("javascript:alert(1)")]
    public void Relative_or_non_http_logo_url_is_rejected(string logoUrl) =>
        _validator.TestValidate(Command(logoUrl: logoUrl)).ShouldHaveValidationErrorFor(x => x.LogoUrl);

    [Fact]
    public void Logo_url_longer_than_500_is_rejected() =>
        _validator.TestValidate(Command(logoUrl: "https://example.com/" + new string('a', 481))).ShouldHaveValidationErrorFor(x => x.LogoUrl);
}
