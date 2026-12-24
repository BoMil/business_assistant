using Business.Domain.Entities;
using Business.Domain.Enums;

namespace Business.Tests.Domain.Entities;

public class TransactionStatusTests
{
    private static readonly DateTime Now = new(2026, 6, 1, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void To_equal_to_now_is_still_in_progress() =>
        Transaction.GetStatus(false, Now.AddHours(-1), Now, Now).Should().Be(TransactionStatus.InProgress);

    [Fact]
    public void To_before_now_is_finished() =>
        Transaction.GetStatus(false, Now.AddHours(-1), Now.AddTicks(-1), Now).Should().Be(TransactionStatus.Finished);

    [Fact]
    public void From_equal_to_now_is_in_progress() =>
        Transaction.GetStatus(false, Now, Now.AddHours(1), Now).Should().Be(TransactionStatus.InProgress);

    [Fact]
    public void Cancelled_wins_over_dates() =>
        Transaction.GetStatus(true, null, null, Now).Should().Be(TransactionStatus.Canceled);

    [Fact]
    public void HasStatus_matches_GetStatus_for_every_status()
    {
        var transactions = new[]
        {
            Rental(Now.AddHours(1), Now.AddHours(2)),     // pending
            Rental(Now, Now.AddHours(1)),                 // in progress (From == now)
            Rental(Now.AddHours(-1), Now),                // in progress (To == now)
            Rental(Now.AddHours(-2), Now.AddTicks(-1)),   // finished
            Rental(null, null),                           // no status
            Transaction.Create(Guid.NewGuid(), TransactionType.Sale, "Prodaja", null, Now.AddHours(-1), null, null, null), // no status
        };
        var cancelled = Rental(Now.AddHours(1), Now.AddHours(2));
        cancelled.Cancel();

        foreach (var status in Enum.GetValues<TransactionStatus>())
        {
            var predicate = Transaction.HasStatus(status, Now).Compile();
            foreach (var transaction in transactions.Append(cancelled))
                predicate(transaction).Should().Be(transaction.GetStatus(Now) == status, $"{status} vs {transaction.From}..{transaction.To}");
        }
    }

    private static Transaction Rental(DateTime? from, DateTime? to) =>
        Transaction.Create(Guid.NewGuid(), TransactionType.Rental, "Proslava", null, from, to, null, null);
}
