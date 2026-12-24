using FluentResults;
using Identity.Application.Repositories;
using Identity.Domain.Enums;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.DeactivateUser;

/// <summary>Soft delete: login and refresh are blocked and the user's refresh tokens are revoked,
/// so reactivating the user doesn't bring old sessions back.</summary>
internal sealed class DeactivateUserCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<DeactivateUserCommand, Result>
{
    public async Task<Result> Handle(DeactivateUserCommand request, CancellationToken cancellationToken)
    {
        // The caller's role is read from the database, not the JWT — an access token outlives a role change or deactivation.
        var caller = await unitOfWork.Users.GetByIdAsync(request.CallerId, request.TenantId, cancellationToken);
        if (caller is not { IsActive: true, Role: UserRole.Owner or UserRole.Admin })
            return Result.Fail(new ForbiddenError("Only an active Owner or Admin can deactivate users."));

        var user = await unitOfWork.Users.GetByIdAsync(request.UserId, request.TenantId, cancellationToken);
        if (user is null)
            return Result.Fail(new NotFoundError($"User '{request.UserId}' not found."));

        if (user.Id == caller.Id)
            return Result.Fail("You can't deactivate yourself.");

        if (user.Role == UserRole.Owner && caller.Role != UserRole.Owner)
            return Result.Fail(new ForbiddenError("Only an Owner can deactivate an Owner."));

        // Known v1 gap: count-then-save is not atomic, two concurrent requests could both pass this check.
        if (user.Role == UserRole.Owner && user.IsActive
            && await unitOfWork.Users.CountActiveOwnersAsync(request.TenantId, cancellationToken) <= 1)
            return Result.Fail("The last active Owner can't be deactivated.");

        user.Deactivate();

        var refreshTokens = await unitOfWork.RefreshTokens.GetActiveByUserIdAsync(user.Id, cancellationToken);
        foreach (var refreshToken in refreshTokens)
            refreshToken.Revoke();

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
