namespace Identity.Presentation.Endpoints.Tenants;

/// <summary>JSON body for PUT /tenants/me.</summary>
public record UpdateMyTenantRequest(
    string Name,
    string PrimaryColor,
    string AccentColor,
    string ErrorColor,
    string? LogoUrl,
    string Currency);
