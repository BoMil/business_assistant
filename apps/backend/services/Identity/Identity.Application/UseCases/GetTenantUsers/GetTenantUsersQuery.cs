using FluentResults;
using Identity.Application.UseCases.Common;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.GetTenantUsers;

public record GetTenantUsersQuery(Guid TenantId) : IQuery<Result<List<TenantUserDto>>>;
