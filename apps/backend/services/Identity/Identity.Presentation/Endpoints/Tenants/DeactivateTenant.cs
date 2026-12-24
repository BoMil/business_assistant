using Identity.Application.UseCases.DeactivateTenant;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>POST /tenants/{id}/deactivate — Soft delete — the tenant's users can no longer log in or refresh; data is kept. Super admin only.</summary>
public static class DeactivateTenant
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost($"{EndpointGroups.Tenants}/{{id:guid}}/deactivate", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.SuperAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        Guid id,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new DeactivateTenantCommand(id), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
