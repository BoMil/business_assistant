using Identity.Application.UseCases.AddTenantUser;
using Identity.Presentation.Endpoints.Common;
using Identity.Presentation.Endpoints.Users;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>
/// POST /tenants/{id}/users
/// Super-admin variant of POST /users: same command and body, but the tenant comes from the
/// route instead of the caller's JWT. The "SuperAdmin" policy replaces POST /users' Owner/Admin check.
/// </summary>
public static class AddUserToTenant
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost($"{EndpointGroups.Tenants}/{{id:guid}}/users", Handle)
                .WithTags(EndpointTags.Tenants)
                .RequireAuthorization(AuthPolicies.SuperAdmin);
        }
    }

    public static async Task<Results<Created<Guid>, ProblemHttpResult>> Handle(
        Guid id,
        AddTenantUserRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var command = new AddTenantUserCommand(
            id,
            request.FirstName,
            request.LastName,
            request.Email,
            request.PhoneNumber,
            request.Password,
            request.Role,
            CallerId: null);

        var result = await sender.Send(command, cancellationToken);

        return result.IsSuccess
            ? TypedResults.Created((string?)null, result.Value)
            : CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
