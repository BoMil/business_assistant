using Business.Application.Repositories;
using Business.Application.UseCases.GetClientById;
using Business.Domain.Entities;
using Shared.Domain.Errors;

namespace Business.Tests.Application.UseCases.GetClientById;

public class GetClientByIdQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkBusiness> _unitOfWork = new();
    private readonly Mock<IClientRepository> _clients = new();
    private readonly GetClientByIdQueryHandler _handler;

    public GetClientByIdQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Clients).Returns(_clients.Object);
        _handler = new GetClientByIdQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_ExistingClient_ReturnsDto()
    {
        var tenantId = Guid.NewGuid();
        var client = Client.Create(tenantId, "Pera Peric", "+381601234567", "pera@example.com", null, "opis");
        _clients.Setup(c => c.GetByIdAsync(client.Id, tenantId, It.IsAny<CancellationToken>())).ReturnsAsync(client);

        var result = await _handler.Handle(new GetClientByIdQuery(client.Id, tenantId), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Value.Id.Should().Be(client.Id);
        result.Value.Name.Should().Be("Pera Peric");
        result.Value.Description.Should().Be("opis");
    }

    [Fact]
    public async Task Handle_MissingClient_ReturnsNotFound()
    {
        _clients.Setup(c => c.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((Client?)null);

        var result = await _handler.Handle(new GetClientByIdQuery(Guid.NewGuid(), Guid.NewGuid()), CancellationToken.None);

        result.IsFailed.Should().BeTrue();
        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
