using System.Security.Claims;
using Business.Application.UseCases.Common;
using Business.Application.UseCases.GetAssetStatistics;
using Business.Presentation.Endpoints.Common;
using Shared.Presentation.ErrorHandling;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;

namespace Business.Presentation.Endpoints.Statistics;

public static class GetAssetStatistics
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet($"{EndpointGroups.Statistics}/assets", Handle)
                .WithTags(EndpointTags.Statistics)
                .RequireAuthorization();
        }
    }

    public static async Task<Results<Ok<AssetsStatisticsDto>, ProblemHttpResult>> Handle(
        ClaimsPrincipal user, ISender sender, CancellationToken cancellationToken, DateTime from, DateTime to, string[]? types)
    {
        var result = await sender.Send(new GetAssetStatisticsQuery(user.GetTenantId(), from, to, types ?? []), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
