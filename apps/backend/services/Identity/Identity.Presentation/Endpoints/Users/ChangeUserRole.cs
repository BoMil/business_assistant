using System.Security.Claims;
using Identity.Application.UseCases.ChangeUserRole;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Users;

/// <summary>PUT /users/{id}/role — change a user's role. TenantAdmin policy; the handler lets only an Owner through.</summary>
public static class ChangeUserRole
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPut($"{EndpointGroups.Users}/{{id:guid}}/role", Handle)
                .WithTags(EndpointTags.Users)
                .RequireAuthorization(AuthPolicies.TenantAdmin);
        }
    }

    public static async Task<Results<NoContent, ProblemHttpResult>> Handle(
        Guid id,
        ChangeUserRoleRequest request,
        ClaimsPrincipal user,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new ChangeUserRoleCommand(user.GetTenantId(), user.GetUserId(), id, request.Role);
        var result = await sender.Send(command, cancellationToken);

        if (result.IsSuccess)
            return TypedResults.NoContent();

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
