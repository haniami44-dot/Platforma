using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Auth;

internal sealed class SessionAuthentication(
    IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder,
    PlatformaDbContext database, AuthSettings settings)
    : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
{
    internal const string SchemeName = "PlatformaSession";

    protected override async Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var token = Request.Cookies[settings.SessionCookie];
        if (!AuthTokens.IsValid(token))
        {
            return AuthenticateResult.NoResult();
        }

        var hash = AuthTokens.Hash(token!);
        var now = DateTime.UtcNow;
        var userId = await database.LoginSessions
            .Where(item => item.TokenHash == hash && item.ExpiresAt > now)
            .Select(item => (Guid?)item.UserId).SingleOrDefaultAsync(Context.RequestAborted);
        if (userId is null)
        {
            return AuthenticateResult.NoResult();
        }

        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, userId.ToString()!)], SchemeName);
        return AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), SchemeName));
    }

    protected override Task HandleChallengeAsync(AuthenticationProperties properties)
    {
        Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Response.WriteAsJsonAsync(new ApiError("UNAUTHORIZED", "Zaloguj się, aby kontynuować."));
    }
}

internal sealed class LoginSessions(PlatformaDbContext database, AuthSettings settings)
{
    public PreparedSession Prepare(Guid userId)
    {
        var token = AuthTokens.New();
        var expiresAt = DateTime.UtcNow.AddDays(7);
        database.LoginSessions.Add(new LoginSession
        {
            TokenHash = AuthTokens.Hash(token), UserId = userId, ExpiresAt = expiresAt
        });
        return new PreparedSession(token, expiresAt);
    }

    public void Issue(HttpContext context, PreparedSession session) =>
        context.Response.Cookies.Append(settings.SessionCookie, session.Token, settings.Cookie(session.ExpiresAt));

    public async Task Revoke(HttpContext context, CancellationToken cancellationToken)
    {
        var token = context.Request.Cookies[settings.SessionCookie];
        if (AuthTokens.IsValid(token))
        {
            var hash = AuthTokens.Hash(token!);
            await database.LoginSessions.Where(item => item.TokenHash == hash).ExecuteDeleteAsync(cancellationToken);
        }

        context.Response.Cookies.Delete(settings.SessionCookie, settings.Cookie());
    }
}

internal sealed record PreparedSession(string Token, DateTime ExpiresAt);

internal static class AuthTokens
{
    public static string New() => WebEncoders.Base64UrlEncode(RandomNumberGenerator.GetBytes(32));

    public static bool IsValid(string? token) => token is { Length: 43 } &&
        token.All(character => char.IsAsciiLetterOrDigit(character) || character is '-' or '_');

    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(token)));
}
