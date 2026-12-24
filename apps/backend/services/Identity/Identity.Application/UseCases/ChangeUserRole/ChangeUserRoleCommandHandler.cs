using FluentResults;
using Identity.Application.Repositories;
using Identity.Domain.Enums;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.ChangeUserRole;

internal sealed class ChangeUserRoleCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<ChangeUserRoleCommand, Result>
{
    public async Task<Result> Handle(ChangeUserRoleCommand request, CancellationToken cancellationToken)
    {
        // The caller's role is read from the database, not the JWT — an access token outlives a role change or deactivation.
        var caller = await unitOfWork.Users.GetByIdAsync(request.CallerId, request.TenantId, cancellationToken);
        if (caller is not { IsActive: true, Role: UserRole.Owner })
            return Result.Fail(new ForbiddenError("Only an active Owner can change roles."));

        var user = await unitOfWork.Users.GetByIdAsync(request.UserId, request.TenantId, cancellationToken);
        if (user is null)
            return Result.Fail(new NotFoundError($"User '{request.UserId}' not found."));

        if (user.Id == caller.Id)
            return Result.Fail("You can't change your own role.");

        // Known v1 gap: count-then-save is not atomic, two concurrent requests could both pass this check.
        if (user.Role == UserRole.Owner && request.Role != UserRole.Owner && user.IsActive
            && await unitOfWork.Users.CountActiveOwnersAsync(request.TenantId, cancellationToken) <= 1)
            return Result.Fail("The last active Owner can't be demoted.");

        user.ChangeRole(request.Role);
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
