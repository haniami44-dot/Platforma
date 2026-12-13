using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Applications;

internal static class ApplicationQueries
{
    public static IQueryable<Application> VisibleTo(this IQueryable<Application> query, Guid accountId) =>
        query.Where(item => item.StudentId == accountId || item.Task.Offer.EmployerId == accountId);

    public static IQueryable<Application> WithSummary(this IQueryable<Application> query) =>
        query.Include(item => item.Task).ThenInclude(task => task.Offer).ThenInclude(offer => offer.Employer)
            .Include(item => item.Submission).ThenInclude(submission => submission!.Evaluation);

    public static async Task<Application?> LockStudentApplication(
        Guid applicationId, Guid studentId, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var application = await database.Applications.FromSql($"""
            SELECT * FROM applications WHERE "ApplicationId" = {applicationId} AND "StudentId" = {studentId} FOR UPDATE
            """).SingleOrDefaultAsync(cancellationToken);
        if (application is not null)
        {
            // Read related rows after acquiring the lock, so they reflect any concurrent submission.
            var entry = database.Entry(application);
            await entry.Reference(item => item.Task).LoadAsync(cancellationToken);
            await entry.Reference(item => item.Submission).LoadAsync(cancellationToken);
        }

        return application;
    }

    public static Task<Application?> LockEmployerApplication(
        Guid applicationId, Guid employerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Applications.FromSql($"""
            SELECT applications.* FROM applications
            JOIN tasks ON applications."TaskId" = tasks."TaskId"
            JOIN offers ON tasks."OfferId" = offers."OfferId"
            WHERE applications."ApplicationId" = {applicationId} AND offers."EmployerId" = {employerId}
            FOR UPDATE OF applications
            """).SingleOrDefaultAsync(cancellationToken);
}
