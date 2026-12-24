using System.Security.Claims;
using Identity.Application.UseCases.AddTenantUser;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Users;

/// <summary>
/// POST /users
/// Adds a new user to the caller's own tenant (TenantId comes from the caller's JWT).
/// Only Owners or Admins (TenantAdmin policy); only an Owner may add another Owner.
/// </summary>
public static class AddTenantUser
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost(EndpointGroups.Users, Handle)
                .WithTags(EndpointTags.Users)
                .RequireAuthorization(AuthPolicies.TenantAdmin);
        }
    }

    public static async Task<Results<Created<Guid>, ProblemHttpResult>> Handle(
        AddTenantUserRequest request,
        ClaimsPrincipal user,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new AddTenantUserCommand(
            user.GetTenantId(),
            request.FirstName,
            request.LastName,
            request.Email,
            request.PhoneNumber,
            request.Password,
            request.Role,
            user.GetUserId());

        var result = await sender.Send(command, cancellationToken);

        return result.IsSuccess
            ? TypedResults.Created((string?)null, result.Value)
            : CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
