namespace Identity.Application.UseCases.Common;

/// <summary>Shared by the tenant validators: a logo URL must be an absolute http(s) URL (no javascript:, data:, relative paths).</summary>
internal static class HttpUrl
{
    public static bool IsAbsolute(string? url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) && (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
}
