using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Application.UseCases.CreateTransaction;
using Business.Domain.Entities;
using Business.Domain.Enums;
using MassTransit;
using Microsoft.Extensions.Logging.Abstractions;
using Shared.Domain.Errors;

namespace Business.Tests.Application.UseCases.CreateTransaction;

public class CreateTransactionCommandHandlerTests
{
    private static readonly DateTime From = new(2026, 6, 1, 10, 0, 0, DateTimeKind.Utc);

    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IAssetRepository> _assets = new();
    private readonly Mock<IClientRepository> _clients = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly CreateTransactionCommandHandler _handler;
    private readonly Guid _tenantId = Guid.NewGuid();
    private readonly Asset _asset;
    private readonly Client _client;

    public CreateTransactionCommandHandlerTests()
    {
        _asset = Asset.Create(_tenantId, "Stolica", null, null, null, 10m, 100, null);
        _client = Client.Create(_tenantId, "Pera Peric", "+381601234567", "pera@example.com", null, null);
        _assets.Setup(a => a.GetByIdAsync(_asset.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_asset);
        _clients.Setup(c => c.GetByIdAsync(_client.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_client);
        _unitOfWork.Setup(u => u.Assets).Returns(_assets.Object);
        _unitOfWork.Setup(u => u.Clients).Returns(_clients.Object);
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new CreateTransactionCommandHandler(
            _unitOfWork.Object, new Mock<IPublishEndpoint>().Object, NullLogger<CreateTransactionCommandHandler>.Instance);
    }

    private CreateTransactionCommand Command(TransactionType type, DateTime? to, Guid? clientId, Guid assetId) =>
        new(_tenantId, Guid.NewGuid(), type, "Proslava", null, From, to, null, null, null, clientId,
            [new TransactionAssetInput(assetId, 1, 10m)], []);

    [Fact]
    public async Task Handle_ClientNotInTenant_ReturnsNotFound()
    {
        var result = await _handler.Handle(Command(TransactionType.Rental, From.AddHours(5), Guid.NewGuid(), _asset.Id), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result.ToResult());
    }

    [Theory]
    [InlineData(TransactionType.Sale, false)]
    [InlineData(TransactionType.Rental, false)] // Rental without To skips the stock check
    [InlineData(TransactionType.Rental, true)]
    public async Task Handle_AssetNotInTenant_ReturnsNotFound(TransactionType type, bool withTo)
    {
        var result = await _handler.Handle(Command(type, withTo ? From.AddHours(5) : null, null, Guid.NewGuid()), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result.ToResult());
    }

    [Fact]
    public async Task Handle_OwnClientAndAsset_Succeeds()
    {
        var result = await _handler.Handle(Command(TransactionType.Sale, null, _client.Id, _asset.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_RemovedAsset_ReturnsNotFound()
    {
        _asset.Remove();

        var result = await _handler.Handle(Command(TransactionType.Sale, null, null, _asset.Id), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result.ToResult());
        result.Errors[0].Message.Should().Be("Asset 'Stolica' has been removed.");
    }

    private void AssertNotFoundAndNothingSaved(FluentResults.Result result)
    {
        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().BeOfType<NotFoundError>();
        _transactions.Verify(t => t.AddAsync(It.IsAny<Transaction>(), It.IsAny<CancellationToken>()), Times.Never);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
