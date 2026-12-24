using FluentResults;
using FluentValidation;
using Identity.Domain.Enums;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.ChangeUserRole;

public record ChangeUserRoleCommand(Guid TenantId, Guid CallerId, Guid UserId, UserRole Role) : ICommand<Result>;

public sealed class ChangeUserRoleCommandValidator : AbstractValidator<ChangeUserRoleCommand>
{
    public ChangeUserRoleCommandValidator()
    {
        RuleFor(x => x.Role).IsInEnum().WithMessage("Role must be Owner, Admin or Member");
    }
}
