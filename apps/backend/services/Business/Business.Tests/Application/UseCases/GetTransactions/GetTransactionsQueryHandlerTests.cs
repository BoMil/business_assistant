using Business.Application.Repositories;
using Business.Application.UseCases.GetTransactions;
using Business.Domain.Entities;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetTransactions;

public class GetTransactionsQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetTransactionsQueryHandler _handler;

    public GetTransactionsQueryHandlerTests()
    {
        _transactions
            .Setup(t => t.GetPagedAsync(It.IsAny<Guid>(), It.IsAny<int>(), It.IsAny<int>(), It.IsAny<string?>(),
                It.IsAny<DateTime?>(), It.IsAny<DateTime?>(), It.IsAny<TransactionStatus?>(),
                It.IsAny<IReadOnlyCollection<TransactionType>>(), It.IsAny<Guid?>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((new List<Transaction>(), 0));
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetTransactionsQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_WithoutFilters_PassesNoFilters()
    {
        var tenantId = Guid.NewGuid();

        await _handler.Handle(new GetTransactionsQuery(tenantId, 1, 20, "pro", null, null, null, [], null), CancellationToken.None);

        _transactions.Verify(t => t.GetPagedAsync(tenantId, 1, 20, "pro", null, null, null,
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.Count == 0), null, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_ParsesStatusAndTypesAndReadsBoundsAsUtc()
    {
        var tenantId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var from = new DateTime(2026, 3, 1, 0, 0, 0, DateTimeKind.Unspecified);
        var to = new DateTime(2026, 4, 1, 0, 0, 0, DateTimeKind.Unspecified);

        await _handler.Handle(
            new GetTransactionsQuery(tenantId, 1, 20, null, from, to, "inProgress", ["rental", "SALE"], clientId), CancellationToken.None);

        _transactions.Verify(t => t.GetPagedAsync(tenantId, 1, 20, null,
            It.Is<DateTime?>(d => d == from && d!.Value.Kind == DateTimeKind.Utc),
            It.Is<DateTime?>(d => d == to && d!.Value.Kind == DateTimeKind.Utc),
            TransactionStatus.InProgress,
            It.Is<IReadOnlyCollection<TransactionType>>(types => types.SequenceEqual(new[] { TransactionType.Rental, TransactionType.Sale })),
            clientId, It.IsAny<CancellationToken>()), Times.Once);
    }
}
