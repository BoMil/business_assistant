using FluentResults;
using FluentValidation;
using Identity.Application.UseCases.Common;
using Identity.Domain.Enums;
using Shared.Application.RequestTypes;

namespace Identity.Application.UseCases.RegisterTenant;

public record RegisterTenantCommand(
    string TenantName,
    string Slug,
    string PrimaryColor,
    string AccentColor,
    string ErrorColor,
    TenantType Type,
    string OwnerFirstName,
    string OwnerLastName,
    string OwnerEmail,
    string OwnerPhoneNumber,
    string OwnerPassword,
    string Currency = "EUR"
) : ICommand<Result<RegisterTenantResult>>
{
    // LoggingBehavior logs every request via {@Data}, which embeds this record's ToString() —
    // override it so OwnerPassword never reaches the logs.
    public override string ToString() =>
        $"{nameof(RegisterTenantCommand)} {{ TenantName = {TenantName}, Slug = {Slug}, PrimaryColor = {PrimaryColor}, AccentColor = {AccentColor}, ErrorColor = {ErrorColor}, Type = {Type}, OwnerFirstName = {OwnerFirstName}, OwnerLastName = {OwnerLastName}, OwnerEmail = {OwnerEmail}, OwnerPhoneNumber = {OwnerPhoneNumber}, OwnerPassword = [REDACTED], Currency = {Currency} }}";
}

public record RegisterTenantResult(Guid TenantId, Guid OwnerId);

public sealed class RegisterTenantCommandValidator : AbstractValidator<RegisterTenantCommand>
{
    public RegisterTenantCommandValidator()
    {
        RuleFor(x => x.TenantName).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("TenantName is required").MaximumLength(200).WithMessage("TenantName must be at most 200 characters");
        RuleFor(x => x.Slug).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("Slug is required").MaximumLength(100).WithMessage("Slug must be at most 100 characters");
        RuleFor(x => x.PrimaryColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("PrimaryColor is required").Matches(HexColor.Pattern).WithMessage("PrimaryColor must be a hex color like #1A237E");
        RuleFor(x => x.AccentColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("AccentColor is required").Matches(HexColor.Pattern).WithMessage("AccentColor must be a hex color like #00BCD4");
        RuleFor(x => x.ErrorColor).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("ErrorColor is required").Matches(HexColor.Pattern).WithMessage("ErrorColor must be a hex color like #EB2E25");
        RuleFor(x => x.Currency).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("Currency is required").Matches("^[A-Z]{3}$").WithMessage("Currency must be a 3-letter ISO 4217 code like EUR");
        RuleFor(x => x.OwnerFirstName).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("OwnerFirstName is required").MaximumLength(100).WithMessage("OwnerFirstName must be at most 100 characters");
        RuleFor(x => x.OwnerLastName).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("OwnerLastName is required").MaximumLength(100).WithMessage("OwnerLastName must be at most 100 characters");
        RuleFor(x => x.OwnerEmail).Cascade(CascadeMode.Stop).NotEmpty().EmailAddress().WithMessage("A valid OwnerEmail is required").MaximumLength(200).WithMessage("OwnerEmail must be at most 200 characters");
        RuleFor(x => x.OwnerPhoneNumber).Cascade(CascadeMode.Stop).NotEmpty().WithMessage("OwnerPhoneNumber is required").MaximumLength(20).WithMessage("OwnerPhoneNumber must be at most 20 characters");
        RuleFor(x => x.OwnerPassword).NotEmpty().MinimumLength(8).WithMessage("OwnerPassword must be at least 8 characters");
    }
}
