using FluentResults;
using FluentValidation;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.SuperAdminLogin;

public record SuperAdminLoginCommand(string Email, string Password) : ICommand<Result<SuperAdminLoginResult>>
{
    // LoggingBehavior logs every request via {@Data}, which embeds this record's ToString() —
    // override it so Password never reaches the logs.
    public override string ToString() => $"{nameof(SuperAdminLoginCommand)} {{ Email = {Email}, Password = [REDACTED] }}";
}

public record SuperAdminLoginResult(string AccessToken);

public sealed class SuperAdminLoginCommandValidator : AbstractValidator<SuperAdminLoginCommand>
{
    public SuperAdminLoginCommandValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().WithMessage("A valid Email is required");
        RuleFor(x => x.Password).NotEmpty().WithMessage("Password is required");
    }
}
