using FluentResults;
using Identity.Application.UseCases.Common;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.GetTenantUserById;

public record GetTenantUserByIdQuery(Guid TenantId, Guid UserId) : IQuery<Result<TenantUserDto>>;
