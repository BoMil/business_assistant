using FluentValidation.TestHelper;
using Identity.Application.UseCases.SuperAdminLogin;

namespace Identity.Tests.Application.UseCases.SuperAdminLogin;

public class SuperAdminLoginCommandValidatorTests
{
    private readonly SuperAdminLoginCommandValidator _validator = new();

    [Fact]
    public void Valid_command_has_no_errors() =>
        _validator.TestValidate(new SuperAdminLoginCommand("admin@example.com", "pass")).ShouldNotHaveAnyValidationErrors();

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    public void Invalid_email_is_rejected(string email) =>
        _validator.TestValidate(new SuperAdminLoginCommand(email, "pass")).ShouldHaveValidationErrorFor(x => x.Email);

    [Fact]
    public void Empty_password_is_rejected() =>
        _validator.TestValidate(new SuperAdminLoginCommand("admin@example.com", "")).ShouldHaveValidationErrorFor(x => x.Password);
}
