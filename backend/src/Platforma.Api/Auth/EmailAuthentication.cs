using System.Net.Mail;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Auth;

internal static class EmailAuthentication
{
    internal const string RateLimitPolicy = "login-mail";

    public static void Map(RouteGroupBuilder auth)
    {
        auth.MapPost("/email/request", RequestLink).RequireRateLimiting(RateLimitPolicy);
        auth.MapPost("/email/confirm", ConfirmLink).RequireRateLimiting(RateLimitPolicy);
    }

    private static async Task<IResult> RequestLink(
        EmailLinkRequest request, HttpContext context, PlatformaDbContext database,
        AuthSettings settings, LoginEmailSender sender, ILogger<LoginEmailSender> logger,
        CancellationToken cancellationToken)
    {
        if (!settings.EmailEnabled)
        {
            return AuthHttp.Error(503, "EMAIL_UNAVAILABLE", "Logowanie e-mailem jest chwilowo niedostępne.");
        }

        var supplied = request.Email?.Trim();
        if (supplied is null || supplied.Length > 254 || !MailAddress.TryCreate(supplied, out var address) ||
            !string.Equals(address.Address, supplied, StringComparison.OrdinalIgnoreCase))
        {
            return AuthHttp.Error(400, "VALIDATION_ERROR", "Podaj poprawny adres e-mail.");
        }

        var email = supplied.ToLowerInvariant();
        if (DemoAccess.IsDemoEmail(email))
        {
            return Results.Accepted();
        }

        var userId = UserEndpoints.UserId(context.User);
        var pending = request.Mode == "external" ? await ExternalAuthentication.ReadPending(context) : null;

        switch (request.Mode)
        {
            case "external" when userId is null && pending is { LinkUserId: null }:
            case "verify" when userId is not null:
            case null or "login" when userId is null:
                break;
            default:
                return AuthHttp.Error(400, "INVALID_LOGIN_REQUEST", "Zacznij logowanie ponownie.");
        }

        var browserToken = context.Request.Cookies[settings.BrowserCookie];
        if (!AuthTokens.IsValid(browserToken))
        {
            browserToken = AuthTokens.New();
        }

        context.Response.Cookies.Append(settings.BrowserCookie, browserToken!, settings.Cookie(DateTime.UtcNow.AddHours(1)));
        var token = AuthTokens.New();
        var now = DateTime.UtcNow;
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        await LockEmail(email, database, cancellationToken);

        var account = await database.Users.AsNoTracking().SingleOrDefaultAsync(item => item.Email == email, cancellationToken);
        var recent = database.EmailLoginLinks.Where(item => item.Email == email && item.CreatedAt > now.AddMinutes(-15));
        if (await recent.CountAsync(cancellationToken) >= 3 || await recent.AnyAsync(item =>
            item.CreatedAt > now.AddSeconds(-30), cancellationToken))
        {
            return Results.Accepted();
        }

        // Send the same response for existing and new accounts. A verified link
        // never grants access to an address inherited from an old OAuth claim.
        if (request.Mode == "verify" && (account?.UserId != userId || account?.EmailVerifiedAt is not null))
        {
            return Results.Accepted();
        }

        database.EmailLoginLinks.Add(new EmailLoginLink
        {
            TokenHash = AuthTokens.Hash(token), BrowserHash = AuthTokens.Hash(browserToken!), Email = email,
            UserId = account?.UserId, ExternalAttempt = pending?.Attempt,
            ReturnUrl = pending?.ReturnUrl ?? AuthHttp.LocalPath(request.ReturnUrl),
            CreatedAt = now, ExpiresAt = now.AddMinutes(15)
        });
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        try
        {
            await sender.Send(email, settings.PublicOrigin + "/logowanie/potwierdz#" + token, cancellationToken);
        }
        catch (Exception exception) when (exception is SmtpException or IOException or UnauthorizedAccessException)
        {
            logger.LogWarning("Sending a Platforma sign-in email failed ({ErrorType}).", exception.GetType().Name);
            return AuthHttp.Error(503, "EMAIL_UNAVAILABLE", "Nie udało się wysłać wiadomości. Spróbuj ponownie później.");
        }

        return Results.Accepted();
    }

    private static async Task<IResult> ConfirmLink(
        ConfirmEmailRequest request, HttpContext context, PlatformaDbContext database,
        AuthSettings settings, LoginSessions sessions, CancellationToken cancellationToken)
    {
        var browser = context.Request.Cookies[settings.BrowserCookie];
        if (!AuthTokens.IsValid(request.Token) || !AuthTokens.IsValid(browser))
        {
            return InvalidLink();
        }

        var tokenHash = AuthTokens.Hash(request.Token!);
        var browserHash = AuthTokens.Hash(browser!);
        var currentUser = UserEndpoints.UserId(context.User);
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var link = await database.EmailLoginLinks.FromSql($"""
            SELECT * FROM email_login_links WHERE "TokenHash" = {tokenHash} AND "BrowserHash" = {browserHash} FOR UPDATE
            """).SingleOrDefaultAsync(cancellationToken);
        var now = DateTime.UtcNow;
        if (link is null || link.UsedAt is not null || link.ExpiresAt <= now || DemoAccess.IsDemoEmail(link.Email))
        {
            return InvalidLink();
        }

        var pending = link.ExternalAttempt is null ? null : await ExternalAuthentication.ReadPending(context);
        if (link.ExternalAttempt is not null && (pending?.Attempt != link.ExternalAttempt || currentUser is not null))
        {
            return InvalidLink();
        }

        await LockEmail(link.Email, database, cancellationToken);
        var account = await database.Users.SingleOrDefaultAsync(item => item.Email == link.Email, cancellationToken);
        if (account is not null && (pending is not null ||
            (account.EmailVerifiedAt is null && account.UserId != currentUser)))
        {
            link.UsedAt = now;
            await database.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
            return AuthHttp.Error(409, "SIGN_IN_WITH_EXISTING_METHOD", "Zaloguj się dotychczasową metodą, aby potwierdzić e-mail lub połączyć logowania.");
        }

        if ((link.UserId is not null && account?.UserId != link.UserId) ||
            (currentUser is not null && account?.UserId != currentUser))
        {
            return InvalidLink();
        }

        if (account is null)
        {
            account = new UserAccount
            {
                UserId = Guid.NewGuid(), Email = link.Email, FirstName = pending?.FirstName ?? "",
                LastName = pending?.LastName ?? "", CreatedAt = now, UpdatedAt = now
            };
            database.Users.Add(account);
        }

        account.EmailVerifiedAt ??= now;
        link.UsedAt = now;
        var session = currentUser is null ? sessions.Prepare(account.UserId) : null;
        await database.SaveChangesAsync(cancellationToken);
        if (pending is not null && !await ExternalAuthentication.TryLink(pending, account.UserId, database, cancellationToken))
        {
            return AuthHttp.Error(409, "EXTERNAL_LOGIN_CONFLICT", "Ta metoda logowania jest już powiązana z kontem.");
        }

        await transaction.CommitAsync(cancellationToken);
        if (session is not null)
        {
            sessions.Issue(context, session);
        }

        if (pending is not null)
        {
            await context.SignOutAsync(ExternalAuthentication.PendingScheme);
        }

        return Results.Ok(new { returnUrl = link.ReturnUrl });
    }

    private static Task LockEmail(string email, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Database.ExecuteSqlInterpolatedAsync($"SELECT pg_advisory_xact_lock(hashtextextended({email}, 4210))",
            cancellationToken);

    private static IResult InvalidLink() => AuthHttp.Error(400, "INVALID_LINK",
        "Link wygasł, został użyty lub pochodzi z innej przeglądarki. Zamów nowy link.");
}

internal sealed record EmailLinkRequest(string? Email, string? ReturnUrl, string? Mode);
internal sealed record ConfirmEmailRequest(string? Token);
