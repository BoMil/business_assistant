using Business.Application.Repositories;
using Business.Application.UseCases.Common;
using Business.Application.UseCases.UpdateTransaction;
using Business.Domain.Entities;
using Business.Domain.Enums;
using MassTransit;
using Microsoft.Extensions.Logging.Abstractions;
using Shared.Domain.Errors;

namespace Business.Tests.Application.UseCases.UpdateTransaction;

public class UpdateTransactionCommandHandlerTests
{
    private static readonly DateTime From = new(2026, 6, 1, 10, 0, 0, DateTimeKind.Utc);

    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IAssetRepository> _assets = new();
    private readonly Mock<IClientRepository> _clients = new();
    private readonly Mock<ITransactionRepository> _transactions = new();
    private readonly UpdateTransactionCommandHandler _handler;
    private readonly Guid _tenantId = Guid.NewGuid();
    private readonly Guid _deletedClientId = Guid.NewGuid();
    private readonly Asset _asset;
    private readonly Client _client;
    private readonly Transaction _transaction;

    public UpdateTransactionCommandHandlerTests()
    {
        _asset = Asset.Create(_tenantId, "Stolica", null, null, null, 10m, 100, null);
        _client = Client.Create(_tenantId, "Pera Peric", "+381601234567", "pera@example.com", null, null);
        // Stored transaction points at a client that no longer exists (clients are hard-deleted).
        _transaction = Transaction.Create(_tenantId, TransactionType.Sale, "Prodaja", null, From, null, null, _deletedClientId);
        _assets.Setup(a => a.GetByIdAsync(_asset.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_asset);
        _clients.Setup(c => c.GetByIdAsync(_client.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_client);
        _transactions.Setup(t => t.GetByIdAsync(_transaction.Id, _tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(_transaction);
        _unitOfWork.Setup(u => u.Assets).Returns(_assets.Object);
        _unitOfWork.Setup(u => u.Clients).Returns(_clients.Object);
        _unitOfWork.Setup(u => u.Transactions).Returns(_transactions.Object);
        _handler = new UpdateTransactionCommandHandler(
            _unitOfWork.Object, new Mock<IPublishEndpoint>().Object, NullLogger<UpdateTransactionCommandHandler>.Instance);
    }

    private UpdateTransactionCommand Command(Guid? clientId, Guid assetId) =>
        new(_transaction.Id, _tenantId, Guid.NewGuid(), "Prodaja 2", null, From, null, null, null, null, clientId,
            [new TransactionAssetInput(assetId, 1, 10m)], []);

    [Fact]
    public async Task Handle_NewClientNotInTenant_ReturnsNotFound()
    {
        var result = await _handler.Handle(Command(Guid.NewGuid(), _asset.Id), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result);
    }

    [Fact]
    public async Task Handle_AssetNotInTenant_ReturnsNotFound()
    {
        var result = await _handler.Handle(Command(_client.Id, Guid.NewGuid()), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result);
    }

    [Fact]
    public async Task Handle_UnchangedClient_IsNotRechecked()
    {
        var result = await _handler.Handle(Command(_deletedClientId, _asset.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _clients.Verify(c => c.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_OwnClientAndAsset_Succeeds()
    {
        var result = await _handler.Handle(Command(_client.Id, _asset.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _transaction.ClientId.Should().Be(_client.Id);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_RemovedAssetAlreadyOnTransaction_Succeeds()
    {
        _transaction.AddAsset(_asset.Id, 1, 10m);
        _asset.Remove();

        var result = await _handler.Handle(Command(_deletedClientId, _asset.Id), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_NewlyAddedRemovedAsset_ReturnsNotFound()
    {
        _asset.Remove();

        var result = await _handler.Handle(Command(_deletedClientId, _asset.Id), CancellationToken.None);

        AssertNotFoundAndNothingSaved(result);
        result.Errors[0].Message.Should().Be("Asset 'Stolica' has been removed.");
    }

    private void AssertNotFoundAndNothingSaved(FluentResults.Result result)
    {
        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().BeOfType<NotFoundError>();
        _transaction.Title.Should().Be("Prodaja");
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Never);
    }
}
