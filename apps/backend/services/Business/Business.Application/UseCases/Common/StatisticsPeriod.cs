namespace Business.Application.UseCases.Common;

/// <summary>Shared by the statistics queries: allowed period bounds and how the incoming from/to are read as UTC.</summary>
internal static class StatisticsPeriod
{
    // Keeps From − (To − From) and AddMonths inside DateTime's range.
    public static readonly DateTime MinFrom = new(2000, 1, 1, 0, 0, 0, DateTimeKind.Utc);
    public static readonly DateTime MaxTo = new(2100, 1, 1, 0, 0, 0, DateTimeKind.Utc);

    /// <summary>Local values are converted; Utc/Unspecified values are taken as UTC (EF and query binding both drop the Kind).</summary>
    public static DateTime ToUtc(DateTime value) =>
        value.Kind == DateTimeKind.Local ? value.ToUniversalTime() : DateTime.SpecifyKind(value, DateTimeKind.Utc);
}
