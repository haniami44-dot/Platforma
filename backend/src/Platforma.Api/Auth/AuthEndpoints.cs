using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Auth;

internal static class AuthEndpoints
{
    public static void Map(WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");
        auth.MapGet("/methods", Methods);
        auth.MapGet("/csrf", Csrf);
        auth.MapPost("/logout", Logout).RequireAuthorization();
        EmailAuthentication.Map(auth);
        ExternalAuthentication.Map(auth);
        DemoAccess.Map(auth);
    }

    private static async Task<IResult> Methods(
        HttpContext context, AuthSettings settings, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var userId = UserEndpoints.UserId(context.User);
        var account = userId is null ? null : await database.Users.AsNoTracking()
            .Where(item => item.UserId == userId).Select(item => new { item.Email, item.EmailVerifiedAt })
            .SingleOrDefaultAsync(cancellationToken);
        var linked = userId is null ? [] : await database.ExternalLogins.Where(item => item.UserId == userId)
            .Select(item => item.Provider).ToListAsync(cancellationToken);
        var pending = await ExternalAuthentication.ReadPending(context);
        return Results.Ok(new
        {
            google = settings.Google.Enabled, microsoft = settings.Microsoft.Enabled, email = settings.EmailEnabled,
            developmentMailbox = !string.IsNullOrWhiteSpace(settings.PickupDirectory),
            linked, accountEmail = account?.Email, emailVerified = account?.EmailVerifiedAt is not null,
            external = pending is null ? null : new
            {
                pending.Provider,
                needsEmail = pending.LinkUserId is null && userId is null,
                canLink = pending.LinkUserId is not null && pending.LinkUserId == userId,
                pending.Email
            }
        });
    }

    private static IResult Csrf(HttpContext context, IAntiforgery antiforgery)
    {
        var tokens = antiforgery.GetAndStoreTokens(context);
        return Results.Ok(new { token = tokens.RequestToken });
    }

    private static async Task<IResult> Logout(
        HttpContext context, LoginSessions sessions, CancellationToken cancellationToken)
    {
        await sessions.Revoke(context, cancellationToken);
        await context.SignOutAsync(ExternalAuthentication.PendingScheme);
        return Results.NoContent();
    }
}
