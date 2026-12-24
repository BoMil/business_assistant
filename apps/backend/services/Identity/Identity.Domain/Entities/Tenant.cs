using Identity.Domain.Enums;
using Shared.Domain.Common;

namespace Identity.Domain.Entities;

public class Tenant : Entity<Guid>
{
    public string Name { get; private set; } = string.Empty;
    public string Slug { get; private set; } = string.Empty;
    public string? LogoUrl { get; private set; }
    public string PrimaryColor { get; private set; } = "#000000";
    public string AccentColor { get; private set; } = "#ffffff";
    public string ErrorColor { get; private set; } = "#eb2e25";
    public bool IsActive { get; private set; }
    public DateTime CreatedAt { get; private set; }
    public TenantType Type { get; private set; }
    public string Currency { get; private set; } = string.Empty;
    public FeatureFlags FeatureFlags { get; private set; } = new();
    public TenantModules Modules { get; private set; } = new();
    public FirebaseConfig FirebaseConfig { get; private set; } = new();

    public ICollection<User> Users { get; private set; } = [];

    private Tenant() { }

    public static Tenant Create(string name, string slug, string primaryColor, string accentColor, string errorColor, TenantType type, string currency)
    {
        return new Tenant
        {
            Id = Guid.NewGuid(),
            Name = name,
            Slug = slug.ToLowerInvariant(),
            PrimaryColor = primaryColor,
            AccentColor = accentColor,
            ErrorColor = errorColor,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            Type = type,
            Currency = currency,
            Modules = TenantModules.CreateDefaults(type)
        };
    }

    public void UpdateBranding(string? logoUrl, string primaryColor, string accentColor, string errorColor)
    {
        LogoUrl = logoUrl;
        PrimaryColor = primaryColor;
        AccentColor = accentColor;
        ErrorColor = errorColor;
    }

    public void SetFirebaseConfig(string androidApiKey, string androidAppId, string projectId, string messagingSenderId, string storageBucket, string encryptedServiceAccountJson)
    {
        FirebaseConfig = new FirebaseConfig
        {
            AndroidApiKey = androidApiKey,
            AndroidAppId = androidAppId,
            ProjectId = projectId,
            MessagingSenderId = messagingSenderId,
            StorageBucket = storageBucket,
            EncryptedServiceAccountJson = encryptedServiceAccountJson
        };
    }

    public void Update(string name, string currency, TenantModules modules, FeatureFlags featureFlags)
    {
        Name = name;
        Currency = currency;
        Modules = modules;
        FeatureFlags = featureFlags;
    }

    /// <summary>Tenant portal settings: leaves modules and feature flags (super admin only) untouched.</summary>
    public void UpdateNameAndCurrency(string name, string currency)
    {
        Name = name;
        Currency = currency;
    }

    public void Deactivate() => IsActive = false;

    public void Activate() => IsActive = true;
}
