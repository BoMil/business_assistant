using Identity.Application.UseCases.UpdateTenant;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>PUT /tenants/{id} — name, branding, currency, modules, feature flags. Slug and Type are immutable. Super admin only.</summary>
public static class UpdateTenant
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut($"{EndpointGroups.Tenants}/{{id:guid}}", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.SuperAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        Guid id,
        UpdateTenantRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new UpdateTenantCommand(
            id, request.Name, request.PrimaryColor, request.AccentColor, request.ErrorColor,
            request.LogoUrl, request.Currency, request.Modules, request.FeatureFlags);

        var result = await sender.Send(command, cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
