using FluentResults;
using Identity.Application.Repositories;
using Identity.Application.UseCases.Common;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.GetTenantUsers;

internal sealed class GetTenantUsersQueryHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<GetTenantUsersQuery, Result<List<TenantUserDto>>>
{
    public async Task<Result<List<TenantUserDto>>> Handle(GetTenantUsersQuery request, CancellationToken cancellationToken)
    {
        var tenant = await unitOfWork.Tenants.GetByIdAsync(request.TenantId, cancellationToken);
        if (tenant is null)
            return Result.Fail(new NotFoundError($"Tenant '{request.TenantId}' not found."));

        var users = await unitOfWork.Users.GetByTenantIdAsync(request.TenantId, cancellationToken);

        var dtos = users
            .Select(u => new TenantUserDto(u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.Role, u.IsActive, u.CreatedAt, u.ImgUrl))
            .ToList();

        return Result.Ok(dtos);
    }
}
