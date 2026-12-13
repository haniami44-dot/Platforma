using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Validators;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Auth;

internal static class ExternalAuthentication
{
    internal const string PendingScheme = "PlatformaExternal";
    private const string FinishPath = "/api/auth/external/finish";

    public static void Register(AuthenticationBuilder authentication, AuthSettings settings)
    {
        authentication.AddCookie(PendingScheme, options =>
        {
            options.Cookie.Name = "platforma.external";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;
            options.Cookie.SecurePolicy = settings.Secure ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
            options.ExpireTimeSpan = TimeSpan.FromMinutes(15);
            options.SlidingExpiration = false;
        });

        foreach (var provider in new[] { settings.Google, settings.Microsoft }.Where(provider => provider.Enabled))
        {
            authentication.AddOpenIdConnect(provider.Name, options =>
            {
                options.Authority = provider.Authority;
                options.ClientId = provider.ClientId!;
                options.ClientSecret = provider.ClientSecret;
                options.SignInScheme = PendingScheme;
                options.CallbackPath = provider.CallbackPath;
                options.ResponseType = OpenIdConnectResponseType.Code;
                options.ResponseMode = OpenIdConnectResponseMode.Query;
                options.UsePkce = true;
                options.MapInboundClaims = false;
                options.SaveTokens = false;
                options.Scope.Add("email");
                options.CorrelationCookie.SameSite = SameSiteMode.Lax;
                options.NonceCookie.SameSite = SameSiteMode.Lax;
                var secure = settings.Secure ? CookieSecurePolicy.Always : CookieSecurePolicy.SameAsRequest;
                options.CorrelationCookie.SecurePolicy = secure;
                options.NonceCookie.SecurePolicy = secure;

                if (provider.Name == "microsoft")
                {
                    options.TokenValidationParameters.IssuerValidator =
                        AadIssuerValidator.GetAadIssuerValidator(provider.Authority).Validate;
                }

                options.Events.OnRedirectToIdentityProvider = context =>
                {
                    context.ProtocolMessage.RedirectUri = settings.PublicOrigin + provider.CallbackPath;
                    return Task.CompletedTask;
                };
                options.Events.OnTokenValidated = context =>
                {
                    if (context.Principal?.FindFirstValue("sub") is not { Length: > 0 } ||
                        string.IsNullOrWhiteSpace(context.SecurityToken.Issuer))
                    {
                        context.Fail("Missing identity claims.");
                    }
                    else
                    {
                        context.Properties!.Items["issuer"] = context.SecurityToken.Issuer;
                        context.Properties.Items["attempt"] = AuthTokens.New();
                    }

                    return Task.CompletedTask;
                };
                options.Events.OnRemoteFailure = context =>
                {
                    context.HandleResponse();
                    context.Response.Redirect(settings.PublicOrigin + "/logowanie?error=external");
                    return Task.CompletedTask;
                };
            });
        }
    }

    public static void Map(RouteGroupBuilder auth)
    {
        auth.MapGet("/external/{provider}/start", Start);
        auth.MapGet("/external/finish", Finish);
        auth.MapPost("/external/link", ConfirmLink).RequireAuthorization();
    }

    private static IResult Start(
        string provider, string? returnUrl, bool? link, ClaimsPrincipal principal, AuthSettings settings)
    {
        if (settings.Provider(provider) is not { Enabled: true })
        {
            return AuthHttp.RedirectToLogin(settings, "error", "unavailable");
        }

        var userId = UserEndpoints.UserId(principal);
        if (link == true && userId is null)
        {
            return Results.Challenge();
        }

        if (link != true && userId is not null)
        {
            return Results.Redirect(settings.PublicOrigin + AuthHttp.LocalPath(returnUrl));
        }

        var properties = new AuthenticationProperties { RedirectUri = settings.PublicOrigin + FinishPath };
        properties.Items["provider"] = provider;
        properties.Items["returnUrl"] = AuthHttp.LocalPath(returnUrl);
        properties.Items["linkUser"] = link == true ? userId?.ToString() : null;
        return Results.Challenge(properties, [provider]);
    }

    private static async Task<IResult> Finish(
        HttpContext context, PlatformaDbContext database, AuthSettings settings,
        LoginSessions sessions, CancellationToken cancellationToken)
    {
        var pending = await ReadPending(context);
        if (pending is null)
        {
            return AuthHttp.RedirectToLogin(settings, "error", "external");
        }

        var owner = await Owner(pending, database, cancellationToken);
        var currentUser = UserEndpoints.UserId(context.User);
        if (pending.LinkUserId is { } linkUser)
        {
            if (currentUser != linkUser || (owner is not null && owner != linkUser))
            {
                await context.SignOutAsync(PendingScheme);
                return AuthHttp.RedirectToLogin(settings, "error", "linked");
            }

            return AuthHttp.RedirectToLogin(settings, "step", "link");
        }

        if (currentUser is not null)
        {
            await context.SignOutAsync(PendingScheme);
            return Results.Redirect(settings.PublicOrigin + pending.ReturnUrl);
        }

        if (owner is null)
        {
            return AuthHttp.RedirectToLogin(settings, "step", "email");
        }

        var session = sessions.Prepare(owner.Value);
        await database.SaveChangesAsync(cancellationToken);
        sessions.Issue(context, session);
        await context.SignOutAsync(PendingScheme);
        return Results.Redirect(settings.PublicOrigin + pending.ReturnUrl);
    }

    private static async Task<IResult> ConfirmLink(
        HttpContext context, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var pending = await ReadPending(context);
        var userId = UserEndpoints.UserId(context.User);
        if (pending?.LinkUserId is null || pending.LinkUserId != userId)
        {
            return AuthHttp.Error(400, "INVALID_EXTERNAL_LOGIN", "Rozpocznij łączenie konta ponownie.");
        }

        var linked = await TryLink(pending, userId!.Value, database, cancellationToken);
        await context.SignOutAsync(PendingScheme);
        return linked ? Results.Ok(new { returnUrl = pending.ReturnUrl })
            : AuthHttp.Error(409, "EXTERNAL_LOGIN_CONFLICT", "Ta metoda logowania jest już powiązana z kontem.");
    }

    internal static async Task<PendingExternal?> ReadPending(HttpContext context)
    {
        var ticket = await context.AuthenticateAsync(PendingScheme);
        if (!ticket.Succeeded || ticket.Principal is null ||
            ticket.Properties?.Items is not { } items ||
            (!items.TryGetValue("provider", out var provider) || provider is null) ||
            (!items.TryGetValue("issuer", out var issuer) || issuer is null) ||
            (!items.TryGetValue("attempt", out var attempt) || attempt is null) ||
            ticket.Principal.FindFirstValue("sub") is not { } subject)
        {
            return null;
        }

        items.TryGetValue("returnUrl", out var returnUrl);
        items.TryGetValue("linkUser", out var linkUser);
        return new PendingExternal(provider, issuer, subject, attempt, AuthHttp.LocalPath(returnUrl),
            Guid.TryParse(linkUser, out var userId) ? userId : null,
            ticket.Principal.FindFirstValue("email"), ticket.Principal.FindFirstValue("given_name"),
            ticket.Principal.FindFirstValue("family_name"));
    }

    internal static async Task<bool> TryLink(
        PendingExternal pending, Guid userId, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        await database.Database.ExecuteSqlInterpolatedAsync($"""
            INSERT INTO external_logins ("Provider", "Issuer", "Subject", "UserId")
            VALUES ({pending.Provider}, {pending.Issuer}, {pending.Subject}, {userId})
            ON CONFLICT DO NOTHING
            """, cancellationToken);
        return await Owner(pending, database, cancellationToken) == userId;
    }

    private static Task<Guid?> Owner(PendingExternal pending, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.ExternalLogins.Where(item => item.Provider == pending.Provider &&
            item.Issuer == pending.Issuer && item.Subject == pending.Subject)
            .Select(item => (Guid?)item.UserId).SingleOrDefaultAsync(cancellationToken);
}

internal sealed record PendingExternal(
    string Provider, string Issuer, string Subject, string Attempt, string ReturnUrl, Guid? LinkUserId,
    string? Email, string? FirstName, string? LastName);

internal static class AuthHttp
{
    public static string LocalPath(string? path) =>
        path is { Length: > 0 and <= 2000 } && path[0] == '/' && !path.StartsWith("//", StringComparison.Ordinal) &&
        !path.Contains('\\') && !path.Any(char.IsControl) ? path : "/oferty";

    public static IResult RedirectToLogin(AuthSettings settings, string key, string value) =>
        Results.Redirect(QueryHelpers.AddQueryString(settings.PublicOrigin + "/logowanie", key, value));

    public static IResult Error(int status, string code, string message) =>
        Results.Json(new ApiError(code, message), statusCode: status);
}
