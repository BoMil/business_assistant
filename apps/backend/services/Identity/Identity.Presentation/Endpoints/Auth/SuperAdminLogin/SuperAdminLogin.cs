using Identity.Application.UseCases.SuperAdminLogin;
using Identity.Presentation.Endpoints.Auth.Login;
using Identity.Presentation.Endpoints.Common;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;
using Shared.Presentation.ErrorHandling;

namespace Identity.Presentation.Endpoints.Auth.SuperAdminLogin;

/// <summary>
/// POST /auth/super-admin/login
/// Authenticates the single platform-owner account (from the "SuperAdmin" config section).
/// Returns only an access token (role=SuperAdmin, no tenantId) — no refresh token.
/// Same body as POST /auth/login.
/// </summary>
public static class SuperAdminLogin
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapPost($"{EndpointGroups.Auth}/super-admin/login", Handle)
                .WithTags(EndpointTags.Auth)
                .AllowAnonymous();
        }
    }

    public static async Task<Results<Ok<SuperAdminLoginResult>, ProblemHttpResult>> Handle(
        LoginRequest request,
        ISender sender,
        CancellationToken cancellationToken)
    {
        var result = await sender.Send(new SuperAdminLoginCommand(request.Email, request.Password), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
