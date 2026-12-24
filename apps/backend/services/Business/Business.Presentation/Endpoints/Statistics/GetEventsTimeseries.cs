using System.Security.Claims;
using Business.Application.UseCases.Common;
using Business.Application.UseCases.GetEventsTimeseries;
using Business.Presentation.Endpoints.Common;
using Shared.Presentation.ErrorHandling;
using MediatR;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Routing;

namespace Business.Presentation.Endpoints.Statistics;

public static class GetEventsTimeseries
{
    public sealed class Endpoint : IEndpoint
    {
        public void MapEndpoint(IEndpointRouteBuilder app)
        {
            app.MapGet($"{EndpointGroups.Statistics}/events/timeseries", Handle)
                .WithTags(EndpointTags.Statistics)
                .RequireAuthorization();
        }
    }

    public static async Task<Results<Ok<List<EventsTimeseriesBucketDto>>, ProblemHttpResult>> Handle(
        ClaimsPrincipal user, ISender sender, CancellationToken cancellationToken,
        DateTime from, DateTime to, string groupBy, string timeZone, string[]? types)
    {
        var result = await sender.Send(new GetEventsTimeseriesQuery(user.GetTenantId(), from, to, groupBy, timeZone, types ?? []), cancellationToken);

        if (result.IsSuccess)
            return TypedResults.Ok(result.Value);

        return CommonHttpErrorHandlers.HandleError(result.Errors[0]);
    }
}
