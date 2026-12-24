using FluentResults;
using FluentValidation;
using Identity.Application.UseCases.Common;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.UpdateTenant;

/// <summary>Slug and Type are deliberately not updatable — the mobile CI build config is keyed by slug.</summary>
public record UpdateTenantCommand(
    Guid Id,
    string Name,
    string PrimaryColor,
    string AccentColor,
    string ErrorColor,
    string? LogoUrl,
    string Currency,
    TenantModulesDto Modules,
    FeatureFlagsDto FeatureFlags
) : ICommand<Result>;

public sealed class UpdateTenantCommandValidator : AbstractValidator<UpdateTenantCommand>
{
    public UpdateTenantCommandValidator()
    {
        RuleFor(x => x.Name).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("Name is required").MaximumLength(200).WithMessage("Name must be at most 200 characters");
        RuleFor(x => x.PrimaryColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("PrimaryColor is required").Matches(HexColor.Pattern).WithMessage("PrimaryColor must be a hex color like #1A237E");
        RuleFor(x => x.AccentColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("AccentColor is required").Matches(HexColor.Pattern).WithMessage("AccentColor must be a hex color like #00BCD4");
        RuleFor(x => x.ErrorColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("ErrorColor is required").Matches(HexColor.Pattern).WithMessage("ErrorColor must be a hex color like #EB2E25");
        RuleFor(x => x.Currency).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("Currency is required").Matches("^[A-Z]{3}$").WithMessage("Currency must be a 3-letter ISO 4217 code like EUR");
        RuleFor(x => x.LogoUrl).Cascade(CascadeMode.Stop)
            .MaximumLength(500).WithMessage("LogoUrl must be at most 500 characters")
            .Must(HttpUrl.IsAbsolute).WithMessage("LogoUrl must be an absolute http or https URL")
            .When(x => !string.IsNullOrWhiteSpace(x.LogoUrl));
        RuleFor(x => x.Modules).NotNull().WithMessage("Modules is required");
        RuleFor(x => x.FeatureFlags).NotNull().WithMessage("FeatureFlags is required");
    }
}
