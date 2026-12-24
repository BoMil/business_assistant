using System.Security.Authentication;
using System.Text;
using Identity.Application.Services;
using Identity.Application.UseCases.SuperAdminLogin;
using Identity.Infrastructure.Messaging;
using Identity.Infrastructure.PushNotifications;
using MassTransit;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Shared.Infrastructure.BlobStorage;

namespace Identity.Infrastructure;

public static class DependencyInjection
{
    /// <summary>
    /// Registers infrastructure services and configures JWT Bearer authentication.
    /// Called from Identity.API's Program.cs alongside the other layer setup methods.
    /// </summary>
    public static IServiceCollection SetupInfrastructureLayer(this IServiceCollection services, IConfiguration configuration)
    {
        // Register concrete implementations for the interfaces defined in Identity.Application.
        // Scoped = one instance per HTTP request.
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddScoped<IJwtProvider, JwtProvider>();
        services.Configure<SuperAdminOptions>(configuration.GetSection("SuperAdmin"));

        // Configure ASP.NET Core to validate incoming JWT tokens on protected endpoints.
        // This middleware runs before the controller/endpoint and rejects requests with invalid tokens.
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,          // rejects expired tokens
                    ValidateIssuerSigningKey = true,  // verifies the signature with our secret
                    ValidIssuer = configuration["Jwt:Issuer"],
                    ValidAudience = configuration["Jwt:Audience"],
                    IssuerSigningKey = new SymmetricSecurityKey(
                        Encoding.UTF8.GetBytes(configuration["Jwt:Secret"]!))
                };
            });

        // Required for UseAuthorization() middleware in Program.cs.
        // Without this, the app throws InvalidOperationException on startup.
        services.AddAuthorization();

        services.SetupBlobStorage(configuration);

        // Persisted to a dedicated blob container (not local disk) so the key ring survives
        // container restarts/redeploys/scale-to-zero — see FirebaseCredentialProtector.cs.
        services.AddDataProtection()
            .PersistKeysToAzureBlobStorage(configuration["DataProtection:StorageConnectionString"]!, "dataprotection-keys", "identity-keys.xml");
        services.AddSingleton<FirebaseAppCache>();
        services.AddScoped<IFirebaseCredentialProtector, FirebaseCredentialProtector>();
        services.AddScoped<IPushNotificationService, FirebasePushNotificationService>();

        services.AddMassTransit(x =>
        {
            x.AddConsumer<TenantNotificationRequestedConsumer>();

            x.UsingRabbitMq((context, cfg) =>
            {
                var useSsl = bool.TryParse(configuration["RabbitMq:UseSsl"], out var parsedUseSsl) && parsedUseSsl;
                var port = (ushort)(useSsl ? 5671 : 5672);

                cfg.Host(configuration["RabbitMq:Host"], port, configuration["RabbitMq:VirtualHost"] ?? "/", h =>
                {
                    h.Username(configuration["RabbitMq:Username"]!);
                    h.Password(configuration["RabbitMq:Password"]!);

                    // CloudAMQP (used in Staging/Production) requires TLS on port 5671; local RabbitMQ container stays on plain 5672.
                    if (useSsl)
                    {
                        h.UseSsl(s => s.Protocol = SslProtocols.Tls12);
                    }
                });
                cfg.ConfigureEndpoints(context);
            });
        });

        return services;
    }
}
