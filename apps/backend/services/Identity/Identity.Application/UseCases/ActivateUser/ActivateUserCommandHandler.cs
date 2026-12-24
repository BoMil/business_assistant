using FluentResults;
using Identity.Application.Repositories;
using Identity.Domain.Enums;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.ActivateUser;

internal sealed class ActivateUserCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<ActivateUserCommand, Result>
{
    public async Task<Result> Handle(ActivateUserCommand request, CancellationToken cancellationToken)
    {
        // The caller's role is read from the database, not the JWT — an access token outlives a role change or deactivation.
        var caller = await unitOfWork.Users.GetByIdAsync(request.CallerId, request.TenantId, cancellationToken);
        if (caller is not { IsActive: true, Role: UserRole.Owner or UserRole.Admin })
            return Result.Fail(new ForbiddenError("Only an active Owner or Admin can activate users."));

        var user = await unitOfWork.Users.GetByIdAsync(request.UserId, request.TenantId, cancellationToken);
        if (user is null)
            return Result.Fail(new NotFoundError($"User '{request.UserId}' not found."));

        if (user.Role == UserRole.Owner && caller.Role != UserRole.Owner)
            return Result.Fail(new ForbiddenError("Only an Owner can activate an Owner."));

        user.Activate();
        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
