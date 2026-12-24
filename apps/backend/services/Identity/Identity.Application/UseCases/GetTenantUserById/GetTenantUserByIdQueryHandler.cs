using FluentResults;
using Identity.Application.Repositories;
using Identity.Application.UseCases.Common;
using MediatR;
using Shared.Domain.Errors;

namespace Identity.Application.UseCases.GetTenantUserById;

internal sealed class GetTenantUserByIdQueryHandler(IUnitOfWorkIdentity unitOfWork)
    : IRequestHandler<GetTenantUserByIdQuery, Result<TenantUserDto>>
{
    public async Task<Result<TenantUserDto>> Handle(GetTenantUserByIdQuery request, CancellationToken cancellationToken)
    {
        var u = await unitOfWork.Users.GetByIdAsync(request.UserId, request.TenantId, cancellationToken);
        if (u is null)
            return Result.Fail(new NotFoundError($"User '{request.UserId}' not found."));

        return Result.Ok(new TenantUserDto(u.Id, u.FirstName, u.LastName, u.Email, u.PhoneNumber, u.Role, u.IsActive, u.CreatedAt, u.ImgUrl));
    }
}
