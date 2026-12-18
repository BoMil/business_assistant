using Business.Application.UseCases.CreateClient;
using FluentValidation.TestHelper;

namespace Business.Tests.Application.UseCases.CreateClient;

public class CreateClientCommandValidatorTests
{
    private readonly CreateClientCommandValidator _validator = new();

    private static CreateClientCommand Command(string name = "Pera Peric", string phone = "+381601234567", string email = "pera@example.com") =>
        new(Guid.NewGuid(), Guid.NewGuid(), name, phone, email, null, null, null, null);

    [Fact]
    public void Valid_command_has_no_errors() =>
        _validator.TestValidate(Command()).ShouldNotHaveAnyValidationErrors();

    [Fact]
    public void Empty_name_is_rejected() =>
        _validator.TestValidate(Command(name: "")).ShouldHaveValidationErrorFor(x => x.Name);

    [Fact]
    public void Empty_phone_is_rejected() =>
        _validator.TestValidate(Command(phone: "")).ShouldHaveValidationErrorFor(x => x.PhoneNumber);

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    public void Invalid_email_is_rejected(string email) =>
        _validator.TestValidate(Command(email: email)).ShouldHaveValidationErrorFor(x => x.Email);
}
