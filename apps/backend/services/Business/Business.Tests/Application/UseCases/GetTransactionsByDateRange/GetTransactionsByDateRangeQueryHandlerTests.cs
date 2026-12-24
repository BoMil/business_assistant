using Business.Application.Repositories;
using Business.Application.UseCases.GetTransactionsByDateRange;
using Business.Domain.Entities;

namespace Business.Tests.Application.UseCases.GetTransactionsByDateRange;

public class GetTransactionsByDateRangeQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetTransactionsByDateRangeQueryHandler _handler;

    public GetTransactionsByDateRangeQueryHandlerTests()
    {
        _transactions
            .Setup(t => t.GetByDateRangeAsync(It.IsAny<Guid>(), It.IsAny<DateTime>(), It.IsAny<DateTime>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<Transaction>());
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetTransactionsByDateRangeQueryHandler(_unitOfWork.Object);
    }

    [Theory]
    [InlineData(DateTimeKind.Utc)]
    [InlineData(DateTimeKind.Unspecified)]
    public async Task Handle_ReadsUtcAndUnspecifiedBoundsAsUtc(DateTimeKind kind)
    {
        var tenantId = Guid.NewGuid();
        var from = new DateTime(2026, 3, 1, 0, 0, 0, kind);
        var to = new DateTime(2026, 4, 1, 0, 0, 0, kind);

        await _handler.Handle(new GetTransactionsByDateRangeQuery(tenantId, from, to), CancellationToken.None);

        _transactions.Verify(t => t.GetByDateRangeAsync(tenantId,
            It.Is<DateTime>(d => d == from && d.Kind == DateTimeKind.Utc),
            It.Is<DateTime>(d => d == to && d.Kind == DateTimeKind.Utc),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_ConvertsLocalBoundsToUtc()
    {
        var from = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Local);
        var to = new DateTime(2026, 4, 1, 0, 0, 0, DateTimeKind.Local);

        await _handler.Handle(new GetTransactionsByDateRangeQuery(Guid.NewGuid(), from, to), CancellationToken.None);

        _transactions.Verify(t => t.GetByDateRangeAsync(It.IsAny<Guid>(),
            It.Is<DateTime>(d => d == from.ToUniversalTime() && d.Kind == DateTimeKind.Utc),
            It.Is<DateTime>(d => d == to.ToUniversalTime() && d.Kind == DateTimeKind.Utc),
            It.IsAny<CancellationToken>()), Times.Once);
    }
}
