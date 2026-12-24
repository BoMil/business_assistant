using FluentResults;
using Identity.Application.Repositories;
using Identity.Application.Services;
using Identity.Domain.Entities;
using Identity.Domain.Enums;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.AddTenantUser;

internal sealed class AddTenantUserCommandHandler(
    IUnitOfWorkIdentity unitOfWork,
    IPasswordHasher passwordHasher)
    : IRequestHandler<AddTenantUserCommand, Result<Guid>>
{
    public async Task<Result<Guid>> Handle(AddTenantUserCommand request, CancellationToken cancellationToken)
    {
        if (request.CallerId is { } callerId)
        {
            // The caller's role is read from the database, not the JWT — an access token outlives a role change or deactivation.
            var caller = await unitOfWork.Users.GetByIdAsync(callerId, request.TenantId, cancellationToken);
            if (caller is not { IsActive: true, Role: UserRole.Owner or UserRole.Admin })
                return Result.Fail(new ForbiddenError("Only an active Owner or Admin can add users."));

            if (request.Role == UserRole.Owner && caller.Role != UserRole.Owner)
                return Result.Fail(new ForbiddenError("Only an Owner can add another Owner."));
        }

        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.TenantId, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.TenantId}' not found."));

        var emailTaken = await unitOfWork.Users.ExistsByEmailAsync(request.Email, cancellationToken);
        if (emailTaken)
            return Result.Fail($"Email '{request.Email}' is already registered.");

        var passwordHash = passwordHasher.Hash(request.Password);
        var user = User.Create(request.FirstName, request.LastName, request.Email, request.PhoneNumber, passwordHash, request.TenantId, request.Role);

        await unitOfWork.Users.AddAsync(user, cancellationToken);
        await unitOfWork.SaveChangesAsync(cancellationToken);

        return Result.Ok(user.Id);
    }
}
