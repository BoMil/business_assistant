using System.Security.Claims;
using Identity.Application.UseCases.DeactivateUser;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Users;

/// <summary>POST /users/{id}/deactivate — soft delete a user of the caller's tenant. Owner/Admin only.</summary>
public static class DeactivateUser
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost($"{EndpointGroups.Users}/{{id:guid}}/deactivate", Handle)
                .WithTags(EndpointTags.Users)
                .RequireAuthorization(AuthPolicies.TenantAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        Guid id,
        ClaimsPrincipal user,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new DeactivateUserCommand(user.GetTenantId(), user.GetUserId(), id);
        var result = await sender.Send(command, cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
