using System.Security.Claims;
using Identity.Application.UseCases.Common;
using Identity.Application.UseCases.GetTenantUsers;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Users;

/// <summary>GET /users — every user of the caller's tenant, active or not. Owner/Admin only.</summary>
public static class GetUsers
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet(EndpointGroups.Users, Handle)
                .WithTags(EndpointTags.Users)
                .RequireAuthorization(AuthPolicies.TenantAdmin);
        }
    }

    public static async Task<Results<Ok<List<TenantUserDto>>, ProblemHttpResult>> Handle(
        ClaimsPrincipal user,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetTenantUsersQuery(user.GetTenantId()), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
