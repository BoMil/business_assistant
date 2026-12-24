using Identity.Application.UseCases.GetTenantById;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>GET /tenants/{id} — full tenant detail. Super admin only.</summary>
public static class GetTenantById
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet($"{EndpointGroups.Tenants}/{{id:guid}}", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.SuperAdmin);
        }
    }

    public static async Task<Results<Ok<TenantDetailDto>, ProblemHttpResult>> Handle(
        Guid id,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetTenantByIdQuery(id), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
