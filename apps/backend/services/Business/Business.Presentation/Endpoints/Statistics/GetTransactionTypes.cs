using System.Security.Claims;
using Business.Application.UseCases.GetTransactionTypes;
using Business.Domain.Enums;
using Business.Presentation.Endpoints.Common;
using Shared.Presentation.ErrorHandling;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;

namespace Business.Presentation.Endpoints.Statistics;

public static class GetTransactionTypes
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet($"{EndpointGroups.Statistics}/types", Handle)
                .WithTags(EndpointTags.Statistics)
                .RequireAuthorization();
        }
    }

    public static async Task<Results<Ok<List<TransactionType>>, ProblemHttpResult>> Handle(
        ClaimsPrincipal user, ISender sender, CancellationToken cancellationToken)
    {
        var result = await sender.Send(new GetTransactionTypesQuery(user.GetTenantId()), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
