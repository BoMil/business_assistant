using FluentResults;
using Identity.Application.Repositories;
using Identity.Application.UseCases.Common;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.GetTenantById;

internal sealed class GetTenantByIdQueryHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<GetTenantByIdQuery, Result<TenantDetailDto>>
{
    public async Task<Result<TenantDetailDto>> Handle(GetTenantByIdQuery request, CancellationToken cancellationToken)
    {
        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.Id, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.Id}' not found."));

        var userCount = await unitOfWork.Users.CountActiveByTenantIdAsync(tenant.Id, cancellationToken);

        return Result.Ok(new TenantDetailDto(
            tenant.Id,
            tenant.Name,
            tenant.Slug,
            tenant.Type,
            tenant.Currency,
            tenant.IsActive,
            tenant.CreatedAt,
            tenant.PrimaryColor,
            tenant.AccentColor,
            tenant.ErrorColor,
            tenant.LogoUrl,
            userCount,
            new TenantModulesDto(tenant.Modules.Events, tenant.Modules.Inventory, tenant.Modules.Clients),
            new FeatureFlagsDto(tenant.FeatureFlags.ThemeChange, tenant.FeatureFlags.Language),
            !string.IsNullOrEmpty(tenant.FirebaseConfig.EncryptedServiceAccountJson)));
    }
}
