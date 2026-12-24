using Identity.Domain.Entities;

namespace Identity.Application.Repositories;

public interface IUserRepository
{
    Task<User?> GetByIdAsync(Guid id, CancellationToken cancellationToken = default);
    Task<User?> GetByIdAsync(Guid id, Guid tenantId, CancellationToken cancellationToken = default);
    Task<User?> GetByEmailAsync(string email, CancellationToken cancellationToken = default);
    Task<List<User>> GetByTenantIdAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<int> CountActiveByTenantIdAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<int> CountActiveOwnersAsync(Guid tenantId, CancellationToken cancellationToken = default);
    Task<bool> ExistsByEmailAsync(string email, CancellationToken cancellationToken = default);
    Task AddAsync(User user, CancellationToken cancellationToken = default);
}
