using FluentResults;
using Identity.Application.Repositories;
using Identity.Domain.Enums;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.UpdateMyTenant;

internal sealed class UpdateMyTenantCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<UpdateMyTenantCommand, Result>
{
    public async Task<Result> Handle(UpdateMyTenantCommand request, CancellationToken cancellationToken)
    {
        // The caller's role is read from the database, not the JWT — an access token outlives a role change or deactivation.
        var caller = await unitOfWork.Users.GetByIdAsync(request.CallerId, request.TenantId, cancellationToken);
        if (caller is not { IsActive: true, Role: UserRole.Owner or UserRole.Admin })
            return Result.Fail(new ForbiddenError("Only an active Owner or Admin can update tenant settings."));

        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.TenantId, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.TenantId}' not found."));

        var logoUrl = string.IsNullOrWhiteSpace(request.LogoUrl) ? null : request.LogoUrl;
        tenant.UpdateBranding(logoUrl, request.PrimaryColor, request.AccentColor, request.ErrorColor);
        tenant.UpdateNameAndCurrency(request.Name, request.Currency);

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
