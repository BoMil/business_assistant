using Identity.Application.UseCases.SetTenantFirebaseConfig;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>
/// PUT /tenants/{slug}/firebase-config
/// Sets a tenant's Firebase project config (client fields + Admin SDK service-account
/// credential, encrypted before storage). Called once, by hand, by whoever manually
/// created the tenant's Firebase project in the Firebase console — that provisioning
/// step is inherently manual/external. Super admin only.
/// </summary>
public static class SetTenantFirebaseConfig
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut($"{EndpointGroups.Tenants}/{{slug}}/firebase-config", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.SuperAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        string slug,
        SetTenantFirebaseConfigRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new SetTenantFirebaseConfigCommand(
            slug,
            request.AndroidApiKey,
            request.AndroidAppId,
            request.ProjectId,
            request.MessagingSenderId,
            request.StorageBucket,
            request.ServiceAccountJson);

        var result = await sender.Send(command, cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
