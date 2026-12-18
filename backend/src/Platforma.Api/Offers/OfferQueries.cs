using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Offers;

internal static class OfferQueries
{
    public static async Task<Guid?> ViewerId(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var userId = UserEndpoints.UserId(principal);
        return userId is null ? null : await database.Employers
            .Where(profile => profile.UserId == userId)
            .Select(profile => (Guid?)profile.UserId)
            .SingleOrDefaultAsync(cancellationToken);
    }

    public static IQueryable<Offer> WithPreview(this IQueryable<Offer> query) =>
        query.AsNoTracking().AsSplitQuery()
            .Include(offer => offer.Employer)
            .Include(offer => offer.Category)
            .Include(offer => offer.Task!).ThenInclude(task => task.Skills).ThenInclude(link => link.Skill)
            .Include(offer => offer.Task!).ThenInclude(task => task.Criteria).ThenInclude(item => item.Levels);

    public static IQueryable<RecruitmentTask> WithPreview(this IQueryable<RecruitmentTask> query) =>
        query.AsSplitQuery()
            .Include(task => task.Skills).ThenInclude(link => link.Skill)
            .Include(task => task.Criteria).ThenInclude(item => item.Levels);

    // Every task, rubric and offer mutation takes the same row lock before changing the aggregate.
    public static Task<Offer?> LockOwnedOffer(
        Guid offerId, Guid employerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Offers.FromSql($"""
            SELECT * FROM offers WHERE "OfferId" = {offerId} AND "EmployerId" = {employerId} FOR UPDATE
            """).SingleOrDefaultAsync(cancellationToken);

    public static Task<Offer?> LockOfferForTask(
        Guid taskId, Guid employerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Offers.FromSql($"""
            SELECT offers.* FROM offers
            JOIN tasks ON tasks."OfferId" = offers."OfferId"
            WHERE tasks."TaskId" = {taskId} AND offers."EmployerId" = {employerId}
            FOR UPDATE OF offers
            """).SingleOrDefaultAsync(cancellationToken);

    public static IQueryable<OfferWithCounts> WithApplicationCounts(
        this IQueryable<Offer> query, PlatformaDbContext database) =>
        query.Select(offer => new OfferWithCounts(offer,
            offer.Task == null ? 0 : offer.Task.Applications.Count,
            offer.Task == null ? 0 : offer.Task.Applications.Count(item => item.Status == Application.SubmittedForReview),
            database.EmployerLogos.Any(logo => logo.EmployerId == offer.EmployerId)));

    public static Task<int> ApplicationCount(Guid offerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Applications.CountAsync(item => item.Task.OfferId == offerId, cancellationToken);

    public static string SearchPattern(string text) =>
        "%" + text.Trim().Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_") + "%";

    public static async Task<IResult> Paginate<T>(
        IQueryable<T> query, int page, int pageSize, Func<T, object> map,
        CancellationToken cancellationToken)
    {
        var totalCount = await query.CountAsync(cancellationToken);
        var offset = ((long)page - 1) * pageSize;
        var items = offset >= totalCount
            ? []
            : (await query.Skip((int)offset).Take(pageSize).ToListAsync(cancellationToken)).Select(map).ToArray();
        return Results.Ok(new { items, page, pageSize, totalCount });
    }
}

internal sealed record OfferWithCounts(Offer Offer, int ApplicationsCount, int ToReviewCount, bool HasLogo);
