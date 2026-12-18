using Business.Application.Repositories;
using Business.Application.UseCases.CreateClient;
using Business.Domain.Entities;
using MassTransit;
using Microsoft.Extensions.Logging.Abstractions;
using Shared.Queues.IntegrationEvents;

namespace Business.Tests.Application.UseCases.CreateClient;

public class CreateClientCommandHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IClientRepository> _clients = new();
    private readonly Mock<IPublishEndpoint> _publishEndpoint = new();
    private readonly CreateClientCommandHandler _handler;

    public CreateClientCommandHandlerTests()
    {
        _unitOfWork.Setup(u => u.Clients).Returns(_clients.Object);
        _handler = new CreateClientCommandHandler(
            _unitOfWork.Object, _publishEndpoint.Object, NullLogger<CreateClientCommandHandler>.Instance);
    }

    private static CreateClientCommand Command(Guid tenantId) =>
        new(tenantId, Guid.NewGuid(), "Pera Peric", "+381601234567", "pera@example.com", null, null, null, null);

    [Fact]
    public async Task Handle_SavesClientUnderCallersTenant()
    {
        var tenantId = Guid.NewGuid();
        Client? added = null;
        _clients.Setup(c => c.AddAsync(It.IsAny<Client>(), It.IsAny<CancellationToken>()))
            .Callback<Client, CancellationToken>((client, _) => added = client);

        var result = await _handler.Handle(Command(tenantId), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        added.Should().NotBeNull();
        added!.TenantId.Should().Be(tenantId);
        result.Value.Should().Be(added.Id);
        _unitOfWork.Verify(u => u.SaveChangesAsync(It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_PublishesTenantNotification()
    {
        var command = Command(Guid.NewGuid());

        await _handler.Handle(command, CancellationToken.None);

        _publishEndpoint.Verify(p => p.Publish(
            It.Is<TenantNotificationRequested>(e => e.TenantId == command.TenantId && e.ExcludeUserId == command.UserId),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_BrokerDown_StillSucceeds()
    {
        _publishEndpoint
            .Setup(p => p.Publish(It.IsAny<TenantNotificationRequested>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidOperationException("broker unreachable"));

        var result = await _handler.Handle(Command(Guid.NewGuid()), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
    }
}
