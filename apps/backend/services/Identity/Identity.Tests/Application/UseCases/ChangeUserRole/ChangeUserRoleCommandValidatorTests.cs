using FluentValidation.TestHelper;
using Identity.Application.UseCases.ChangeUserRole;
using Identity.Domain.Enums;

namespace Identity.Tests.Application.UseCases.ChangeUserRole;

public class ChangeUserRoleCommandValidatorTests
{
    private readonly ChangeUserRoleCommandValidator _validator = new();

    [Fact]
    public void Unknown_role_is_rejected()
    {
        var result = _validator.TestValidate(new ChangeUserRoleCommand(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), (UserRole)99));

        result.ShouldHaveValidationErrorFor(x => x.Role);
    }
}
