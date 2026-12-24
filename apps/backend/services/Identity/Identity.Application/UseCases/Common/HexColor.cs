namespace Identity.Application.UseCases.Common;

/// <summary>Shared by the tenant validators: tenant colors are stored as "#RRGGBB".</summary>
internal static class HexColor
{
    // "#RRGGBB" — mobile CI prepends the alpha byte itself (mobile-android.yml).
    public const string Pattern = "^#[0-9A-Fa-f]{6}$";
}
