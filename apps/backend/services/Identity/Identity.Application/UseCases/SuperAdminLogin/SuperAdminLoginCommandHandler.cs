using FluentResults;
using Identity.Application.Services;
using MediatR;
using Microsoft.Extensions.Options;

namespace Identity.Application.UseCases.SuperAdminLogin;

internal sealed class SuperAdminLoginCommandHandler(
    IOptions<SuperAdminOptions> options,
    IPasswordHasher passwordHasher,
    IJwtProvider jwtProvider)
    : IRequestHandler<SuperAdminLoginCommand, Result<SuperAdminLoginResult>>
{
    public Task<Result<SuperAdminLoginResult>> Handle(SuperAdminLoginCommand request, CancellationToken cancellationToken)
    {
        var superAdmin = options.Value;

        // Same message as the tenant login, so the response doesn't tell which part was wrong.
        // A value that isn't a BCrypt hash (e.g. the appsettings.json placeholder) is a
        // misconfiguration: fail the login instead of letting Verify throw a 500.
        if (string.IsNullOrEmpty(superAdmin.PasswordHash) || !superAdmin.PasswordHash.StartsWith("$2"))
            return Task.FromResult(Result.Fail<SuperAdminLoginResult>("Invalid email or password."));

        // Verify always runs and "&" doesn't short-circuit, so a wrong email takes as long as a
        // wrong password and the response time doesn't reveal the email.
        var passwordMatches = passwordHasher.Verify(request.Password, superAdmin.PasswordHash);
        var emailMatches = string.Equals(request.Email, superAdmin.Email, StringComparison.OrdinalIgnoreCase);
        if (!(emailMatches & passwordMatches))
            return Task.FromResult(Result.Fail<SuperAdminLoginResult>("Invalid email or password."));

        var accessToken = jwtProvider.GenerateSuperAdminAccessToken(superAdmin.Email);
        return Task.FromResult(Result.Ok(new SuperAdminLoginResult(accessToken)));
    }
}
