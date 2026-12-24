using FluentResults;
using Identity.Domain.Enums;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.GetTenants;

public record GetTenantsQuery : IQuery<Result<List<TenantSummaryDto>>>;

public record TenantSummaryDto(
    Guid Id,
    string Name,
    string Slug,
    TenantType Type,
    string Currency,
    bool IsActive,
    DateTime CreatedAt,
    string PrimaryColor,
    string? LogoUrl,
    int UserCount);
