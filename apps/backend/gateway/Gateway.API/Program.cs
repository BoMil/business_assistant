// ─────────────────────────────────────────────────────────────────────────────
// Gateway.API — jedini ulaz za mobilnu/web aplikaciju.
//
// Ovo NIJE Clean Architecture mikroservis (nema Domain/Application/Persistence
// slojeve) — cist YARP reverse proxy, rutira po path prefiksu ka pravim
// mikroservisima. Ruta -> Cluster mapiranje je u appsettings.json ("ReverseProxy").
//
// Autentikacija/autorizacija se NE proverava ovde — Authorization header
// prolazi kroz proxy nepromenjen, svaki backend servis i dalje sam validira JWT.
// ─────────────────────────────────────────────────────────────────────────────

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddReverseProxy()
    .LoadFromConfig(builder.Configuration.GetSection("ReverseProxy"));

// CORS za Angular dashboard-e (browser) — origini iz konfiguracije. Bez credentials:
// auth je bearer token u Authorization header-u, nema cookie-ja.
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options =>
    options.AddDefaultPolicy(policy =>
        policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod()));

var app = builder.Build();

// Mora pre MapReverseProxy — preflight OPTIONS se odgovara ovde, ne prosledjuje se servisima.
app.UseCors();

app.MapReverseProxy();

app.Run();
