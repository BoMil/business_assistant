using System.Security.Claims;
using Identity.Application.UseCases.UpdateMyTenant;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>PUT /tenants/me — the caller's own tenant: name, branding, currency. Owner/Admin only.</summary>
public static class UpdateMyTenant
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut($"{EndpointGroups.Tenants}/me", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.TenantAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        UpdateMyTenantRequest request,
        ClaimsPrincipal user,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new UpdateMyTenantCommand(
            user.GetTenantId(), user.GetUserId(), request.Name, request.PrimaryColor, request.AccentColor, request.ErrorColor,
            request.LogoUrl, request.Currency);

        var result = await sender.Send(command, cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
