using Identity.Application.UseCases.Common;

namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>JSON body for PUT /tenants/{id}.</summary>
public record UpdateTenantRequest(
    string Name,
    string PrimaryColor,
    string AccentColor,
    string ErrorColor,
    string? LogoUrl,
    string Currency,
    TenantModulesDto Modules,
    FeatureFlagsDto FeatureFlags);
