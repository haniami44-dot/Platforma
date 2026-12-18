using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.HttpOverrides;
using System.Threading.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Auth;
using Platforma.Api.Data;
using Platforma.Api.Offers;
using Platforma.Api.Users;

var builder = WebApplication.CreateBuilder(args);
if (args is ["--migrate"])
{
    await using var database = new PlatformaDbContext(new DbContextOptionsBuilder<PlatformaDbContext>()
        .UseNpgsql(builder.Configuration.GetConnectionString("Platforma"))
        .Options);
    await database.Database.MigrateAsync();
    return;
}

var authSettings = new AuthSettings(builder.Configuration, builder.Environment);
builder.Services.AddSingleton(authSettings);
builder.Services.AddScoped<LoginSessions>();
builder.Services.AddScoped<LoginEmailSender>();

builder.Services.AddDbContext<PlatformaDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Platforma")));

var authentication = builder.Services.AddAuthentication(SessionAuthentication.SchemeName)
    .AddScheme<AuthenticationSchemeOptions, SessionAuthentication>(SessionAuthentication.SchemeName, _ => { });
ExternalAuthentication.Register(authentication, authSettings);

builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.SuppressReadingTokenFromFormBody = true;
    options.Cookie.Name = "platforma.csrf";
    options.Cookie.SecurePolicy = authSettings.Secure ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
});
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy(EmailAuthentication.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 24, Window = TimeSpan.FromMinutes(15) }));
    options.AddPolicy(DemoAccess.RateLimitPolicy, context =>
        RateLimitPartition.GetFixedWindowLimiter(context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(15) }));
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        await context.HttpContext.Response.WriteAsJsonAsync(new ApiError("TOO_MANY_REQUESTS",
            "Za dużo prób logowania. Spróbuj ponownie później."), cancellationToken);
    };
});
builder.Services.AddAuthorization();

var app = builder.Build();
if (app.Configuration.GetValue<bool>("RENDER") && app.Configuration["RENDER_SERVICE_TYPE"] == "web")
{
    // Render terminates TLS before forwarding requests to the container.
    // Only restore the scheme from its ingress, leaving client IP and host unchanged.
    var forwardedHeaders = new ForwardedHeadersOptions
    {
        ForwardedHeaders = ForwardedHeaders.XForwardedProto,
        ForwardLimit = 1
    };
    forwardedHeaders.KnownIPNetworks.Clear();
    forwardedHeaders.KnownProxies.Clear();
    app.UseForwardedHeaders(forwardedHeaders);
}

var hasFrontend = app.Environment.WebRootFileProvider.GetFileInfo("index.html").Exists;
if (hasFrontend)
{
    app.UseStaticFiles();
}

app.UseStatusCodePages(async context =>
{
    var response = context.HttpContext.Response;
    if (response.StatusCode == StatusCodes.Status400BadRequest)
    {
        await response.WriteAsJsonAsync(new ApiError("VALIDATION_ERROR", "Niepoprawne dane.",
            new Dictionary<string, string[]> { ["request"] = ["Sprawdź dane żądania."] }));
    }
    else if (response.StatusCode == StatusCodes.Status404NotFound)
    {
        await response.WriteAsJsonAsync(new ApiError("NOT_FOUND", "Nie znaleziono zasobu."));
    }
});
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        if (context.Request.Path.StartsWithSegments("/api/auth") || context.User.Identity?.IsAuthenticated == true)
        {
            context.Response.Headers.CacheControl = "private, no-store";
        }

        if (HttpMethods.IsPost(context.Request.Method) || HttpMethods.IsPut(context.Request.Method) ||
            HttpMethods.IsPatch(context.Request.Method) || HttpMethods.IsDelete(context.Request.Method))
        {
            try
            {
                await context.RequestServices.GetRequiredService<IAntiforgery>().ValidateRequestAsync(context);
            }
            catch (AntiforgeryValidationException)
            {
                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                await context.Response.WriteAsJsonAsync(new ApiError("INVALID_CSRF", "Odśwież stronę i spróbuj ponownie."));
                return;
            }
        }
    }

    await next();
});

AuthEndpoints.Map(app);
app.MapGet("/health", async (PlatformaDbContext database, CancellationToken cancellationToken) =>
    await database.Database.CanConnectAsync(cancellationToken)
        ? Results.Ok()
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));
app.MapGet("/api/users/me", UserEndpoints.GetMe).RequireAuthorization();
ProfileEndpoints.Map(app);
OfferEndpoints.Map(app);
TaskEndpoints.Map(app);
TaskTemplateEndpoints.Map(app);
TaskMaterialEndpoints.Map(app);
CatalogEndpoints.Map(app);
ApplicationEndpoints.Map(app);
SubmissionEndpoints.Map(app);
EvaluationEndpoints.Map(app);
if (hasFrontend)
{
    app.MapFallback("/api/{**path}", () => Results.NotFound());
    app.MapFallbackToFile("index.html");
}
app.Run();
