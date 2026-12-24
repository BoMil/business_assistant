using Identity.Application.Repositories;
using Identity.Application.UseCases.GetTenantUserById;
using Identity.Domain.Entities;
using Shared.Domain.Errors;

namespace Identity.Tests.Application.UseCases.GetTenantUserById;

public class GetTenantUserByIdQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly GetTenantUserByIdQueryHandler _handler;

    public GetTenantUserByIdQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Users).Returns(_users.Object);
        _handler = new GetTenantUserByIdQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_UserOfTenant_ReturnsDto()
    {
        var tenant = TestData.Tenant();
        var user = TestData.UserOf(tenant);
        _users.Setup(u => u.GetByIdAsync(user.Id, tenant.Id, It.IsAny<CancellationToken>())).ReturnsAsync(user);

        var result = await _handler.Handle(new GetTenantUserByIdQuery(tenant.Id, user.Id), CancellationToken.None);

        result.Value.Id.Should().Be(user.Id);
        result.Value.Email.Should().Be(user.Email);
    }

    [Fact]
    public async Task Handle_UserOfAnotherTenant_ReturnsNotFound()
    {
        var user = TestData.UserOf(TestData.Tenant());
        _users.Setup(u => u.GetByIdAsync(It.IsAny<Guid>(), It.IsAny<Guid>(), It.IsAny<CancellationToken>())).ReturnsAsync((User?)null);

        var result = await _handler.Handle(new GetTenantUserByIdQuery(Guid.NewGuid(), user.Id), CancellationToken.None);

        result.Errors[0].Should().BeOfType<NotFoundError>();
    }
}
