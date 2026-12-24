using FluentResults;
using Identity.Application.UseCases.Common;
using Identity.Domain.Enums;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.GetTenantById;

public record GetTenantByIdQuery(Guid Id) : IQuery<Result<TenantDetailDto>>;

/// <summary>Firebase values (and the encrypted service-account secret) are never returned —
/// only whether a config has been set.</summary>
public record TenantDetailDto(
    Guid Id,
    string Name,
    string Slug,
    TenantType Type,
    string Currency,
    bool IsActive,
    DateTime CreatedAt,
    string PrimaryColor,
    string AccentColor,
    string ErrorColor,
    string? LogoUrl,
    int UserCount,
    TenantModulesDto Modules,
    FeatureFlagsDto FeatureFlags,
    bool HasFirebaseConfig);
