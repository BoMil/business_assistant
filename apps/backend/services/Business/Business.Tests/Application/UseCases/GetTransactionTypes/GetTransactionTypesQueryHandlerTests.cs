using Business.Application.Repositories;
using Business.Application.UseCases.GetTransactionTypes;
using Business.Domain.Enums;

namespace Business.Tests.Application.UseCases.GetTransactionTypes;

public class GetTransactionTypesQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly GetTransactionTypesQueryHandler _handler;

    public GetTransactionTypesQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new GetTransactionTypesQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_returns_the_tenants_types_from_the_repository()
    {
        var tenantId = Guid.NewGuid();
        _transactions.Setup(t => t.GetTypesAsync(tenantId, It.IsAny<CancellationToken>()))
            .ReturnsAsync([TransactionType.Rental, TransactionType.Sale]);

        var result = await _handler.Handle(new GetTransactionTypesQuery(tenantId), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().Equal(TransactionType.Rental, TransactionType.Sale);
    }
}
