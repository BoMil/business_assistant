using FluentResults;
using Identity.Application.Repositories;
using Identity.Application.Services;
using Identity.Application.UseCases.Common;
using MediatR;
using DomainRefreshToken = Identity.Domain.Entities.RefreshToken;

namespace Identity.Application.UseCases.Login;

internal sealed class LoginCommandHandler(
    IUnitOfWorkIdentity unitOfWork,
    IPasswordHasher passwordHasher,
    IJwtProvider jwtProvider)
    : IRequestHandler<LoginCommand, Result<LoginResult>>
{
    // BCrypt hash (cost 11, same as real hashes) of a throwaway password. Verified when the email is
    // unknown, so that case takes as long as a wrong password and response time doesn't reveal which emails exist.
    private static readonly string DummyPasswordHash = "$2y$11$9ameCo.9FbuSy0FQE46y2exSmvhSTiIU3YW1CIF3vMFvFU1i9W5Hm";

    public async Task<Result<LoginResult>> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var user = await unitOfWork.Users.GetByEmailAsync(request.Email, cancellationToken);
        var passwordValid = passwordHasher.Verify(request.Password, user?.PasswordHash ?? DummyPasswordHash);
        if (user is null || !passwordValid)
            return Result.Fail("Invalid email or password.");

        if (!user.IsActive)
            return Result.Fail("Account is deactivated.");

        if (!user.Tenant.IsActive)
            return Result.Fail("Tenant is deactivated.");

        var accessToken = jwtProvider.GenerateAccessToken(user);
        var rawRefreshToken = jwtProvider.GenerateRefreshToken();

        var refreshToken = DomainRefreshToken.Create(user.Id, rawRefreshToken);
        await unitOfWork.RefreshTokens.AddAsync(refreshToken, cancellationToken);
        // → EF Core gleda šta je promenio, pravi INSERT/UPDATE SQL naredbe, izvršava ih
        await unitOfWork.SaveChangesAsync(cancellationToken);

        var config = new TenantConfigDto(
            user.Tenant.Id,
            user.Tenant.Name,
            user.Tenant.LogoUrl,
            user.Tenant.PrimaryColor,
            user.Tenant.AccentColor,
            user.Tenant.ErrorColor,
            user.Tenant.Type,
            user.Tenant.Currency,
            user.Tenant.Modules.Events,
            user.Tenant.Modules.Inventory,
            user.Tenant.Modules.Clients,
            user.Tenant.FeatureFlags.ThemeChange,
            user.Tenant.FeatureFlags.Language,
            user.Tenant.FirebaseConfig.AndroidApiKey,
            user.Tenant.FirebaseConfig.AndroidAppId,
            user.Tenant.FirebaseConfig.ProjectId,
            user.Tenant.FirebaseConfig.MessagingSenderId,
            user.Tenant.FirebaseConfig.StorageBucket);

        return Result.Ok(new LoginResult(accessToken, rawRefreshToken, config));
    }
}
