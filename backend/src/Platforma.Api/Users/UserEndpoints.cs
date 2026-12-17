using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Users;

internal static class UserEndpoints
{
    public static async Task<IResult> GetMe(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var account = await FindAccount(database, UserId(principal)!.Value, cancellationToken);
        if (account is null)
        {
            return Results.Challenge();
        }

        var profileType = account.Student is not null ? "Student" : account.Employer is not null ? "Employer" : null;
        var profileCompleted = account.Student?.TermsAcceptedAt is not null || account.Employer is not null;
        return Results.Ok(new CurrentUser(account.UserId, account.Email, account.FirstName, account.LastName,
            profileType, profileCompleted, account.DemoWorkspaceId is not null));
    }

    internal static Guid? UserId(ClaimsPrincipal principal) =>
        Guid.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var userId) ? userId : null;

    internal static Task<UserAccount?> FindAccount(
        PlatformaDbContext database, Guid userId, CancellationToken cancellationToken) =>
        database.Users.AsNoTracking().Include(account => account.Student).Include(account => account.Employer)
            .SingleOrDefaultAsync(account => account.UserId == userId, cancellationToken);
}

internal sealed record CurrentUser(
    Guid UserId, string Email, string FirstName, string LastName, string? ProfileType, bool ProfileCompleted, bool IsDemo);

internal sealed record ApiError(string Code, string Message, object? Details = null);
