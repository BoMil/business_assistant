using Identity.Application.Repositories;
using Identity.Application.UseCases.GetTenants;
using Identity.Domain.Entities;

namespace Identity.Tests.Application.UseCases.GetTenants;

public class GetTenantsQueryHandlerTests
{
    private readonly Mock<IUnitOfWorkIdentity> _unitOfWork = new();
    private readonly Mock<ITenantRepository> _tenants = new();
    private readonly GetTenantsQueryHandler _handler;

    public GetTenantsQueryHandlerTests()
    {
        _unitOfWork.Setup(u => u.Tenants).Returns(_tenants.Object);
        _handler = new GetTenantsQueryHandler(_unitOfWork.Object);
    }

    [Fact]
    public async Task Handle_MapsTenantsWithActiveUserCount()
    {
        var tenant = TestData.Tenant();
        _tenants.Setup(t => t.GetAllWithActiveUserCountAsync(It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<(Tenant, int)> { (tenant, 3) });

        var result = await _handler.Handle(new GetTenantsQuery(), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        var dto = result.Value.Should().ContainSingle().Subject;
        dto.Id.Should().Be(tenant.Id);
        dto.Slug.Should().Be("acme");
        dto.PrimaryColor.Should().Be("#1A237E");
        dto.IsActive.Should().BeTrue();
        dto.UserCount.Should().Be(3);
    }
}
