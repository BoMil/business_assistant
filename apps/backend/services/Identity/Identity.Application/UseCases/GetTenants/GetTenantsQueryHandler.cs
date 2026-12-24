using FluentResults;
using Identity.Application.Repositories;
using MediatR;

namespace Identity.Application.UseCases.GetTenants;

internal sealed class GetTenantsQueryHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<GetTenantsQuery, Result<List<TenantSummaryDto>>>
{
    public async Task<Result<List<TenantSummaryDto>>> Handle(GetTenantsQuery request, CancellationToken cancellationToken)
    {
        var tenants = await unitOfWork.Tenants.GetAllWithActiveUserCountAsync(cancellationToken);

        var dtos = tenants
            .Select(x => new TenantSummaryDto(
                x.Tenant.Id, x.Tenant.Name, x.Tenant.Slug, x.Tenant.Type, x.Tenant.Currency, x.Tenant.IsActive,
                x.Tenant.CreatedAt, x.Tenant.PrimaryColor, x.Tenant.LogoUrl, x.ActiveUserCount))
            .ToList();

        return Result.Ok(dtos);
    }
}
