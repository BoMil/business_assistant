using FluentResults;
using Identity.Application.Repositories;
using Identity.Domain.Entities;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.UpdateTenant;

internal sealed class UpdateTenantCommandHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<UpdateTenantCommand, Result>
{
    public async Task<Result> Handle(UpdateTenantCommand request, CancellationToken cancellationToken)
    {
        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.Id, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.Id}' not found."));

        var logoUrl = string.IsNullOrWhiteSpace(request.LogoUrl) ? null : request.LogoUrl;
        tenant.UpdateBranding(logoUrl, request.PrimaryColor, request.AccentColor, request.ErrorColor);
        tenant.Update(
            request.Name,
            request.Currency,
            new TenantModules { Events = request.Modules.Events, Inventory = request.Modules.Inventory, Clients = request.Modules.Clients },
            new FeatureFlags { ThemeChange = request.FeatureFlags.ThemeChange, Language = request.FeatureFlags.Language });

        await unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Ok();
    }
}
