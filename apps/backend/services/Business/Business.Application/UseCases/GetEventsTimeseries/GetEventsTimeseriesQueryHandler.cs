using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Domain.Enums;
using FluentResults;
using MediatR;

namespace Business.Application.UseCases.GetEventsTimeseries;

/// <summary>
/// Money is summed per event in SQL; the bucketing happens here because SQL Server's AT TIME ZONE
/// only knows Windows zone names, not IANA ones. Buckets are calendar days/weeks (Monday first)/months
/// in the requested zone, so a bucket can be 23 or 25 hours long around a DST change.
/// </summary>
internal sealed class GetEventsTimeseriesQueryHandler(IUnitOfWorkBusiness unitOfWork)
    : IRequestHandler<GetEventsTimeseriesQuery, Result<List<EventsTimeseriesBucketDto>>>
{
    public async Task<Result<List<EventsTimeseriesBucketDto>>> Handle(GetEventsTimeseriesQuery request, CancellationToken cancellationToken)
    {
        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(request.TimeZone);
        var groupBy = Enum.Parse<StatisticsGroupBy>(request.GroupBy, ignoreCase: true);
        var from = StatisticsPeriod.ToUtc(request.From);
        var to = StatisticsPeriod.ToUtc(request.To);
        var types = request.Types.Select(t => Enum.Parse<TransactionType>(t, ignoreCase: true)).ToList();

        var rows = await unitOfWork.Transactions.GetTotalsAsync(request.TenantId, from, to, types, cancellationToken);

        // Local bucket start -> events in it. Every bucket in [from, to) is created up front so empty ones come back as zeros.
        var buckets = new SortedDictionary<DateTime, List<TransactionTotalsRow>>();
        for (var local = BucketStart(TimeZoneInfo.ConvertTimeFromUtc(from, timeZone), groupBy);
             ToUtc(local, timeZone) < to;
             local = Next(local, groupBy))
        {
            buckets[local] = [];
        }

        foreach (var row in rows.Where(r => !r.IsCancelled))
        {
            var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(row.From, DateTimeKind.Utc), timeZone);
            // Normally every key exists already; a zone whose midnight is skipped or repeated can still yield a new one.
            var start = BucketStart(local, groupBy);
            if (!buckets.TryGetValue(start, out var bucket))
                buckets[start] = bucket = [];
            bucket.Add(row);
        }

        var result = buckets.Select(bucket =>
        {
            var revenue = bucket.Value.Sum(r => r.AssetsTotal + r.IncludedCostsTotal);
            var costs = bucket.Value.Sum(r => r.AllCostsTotal);
            return new EventsTimeseriesBucketDto(ToUtc(bucket.Key, timeZone), revenue, costs, revenue - costs, bucket.Value.Count);
        }).ToList();

        return Result.Ok(result);
    }

    private static DateTime BucketStart(DateTime local, StatisticsGroupBy groupBy) => groupBy switch
    {
        StatisticsGroupBy.Week => local.Date.AddDays(-(((int)local.DayOfWeek + 6) % 7)),
        StatisticsGroupBy.Month => new DateTime(local.Year, local.Month, 1),
        _ => local.Date
    };

    private static DateTime Next(DateTime localBucketStart, StatisticsGroupBy groupBy) => groupBy switch
    {
        StatisticsGroupBy.Week => localBucketStart.AddDays(7),
        StatisticsGroupBy.Month => localBucketStart.AddMonths(1),
        _ => localBucketStart.AddDays(1)
    };

    private static DateTime ToUtc(DateTime localBucketStart, TimeZoneInfo timeZone)
    {
        // Zones that switch DST at midnight have no local 00:00 on that day — the day then starts an hour later.
        if (timeZone.IsInvalidTime(localBucketStart))
            localBucketStart = localBucketStart.AddHours(1);

        return TimeZoneInfo.ConvertTimeToUtc(localBucketStart, timeZone);
    }
}
