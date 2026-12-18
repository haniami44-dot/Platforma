using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Offers;
using Platforma.Api.Users;

namespace Platforma.Api.Applications;

internal static class ApplicationEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapPost("/api/tasks/{taskId:guid}/applications", Apply).RequireAuthorization();
        app.MapGet("/api/employers/me/applications", EmployerList).RequireAuthorization();

        var applications = app.MapGroup("/api/applications").RequireAuthorization();
        applications.MapGet("/me", Mine);
        applications.MapGet("/{applicationId:guid}", Get);
        applications.MapPost("/{applicationId:guid}/start", Start);
        applications.MapPost("/{applicationId:guid}/next-stage", SetNextStage);
    }

    private static async Task<IResult> Apply(
        Guid taskId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (!await database.Students.AnyAsync(student => student.UserId == accountId &&
            student.TermsAcceptedAt != null, cancellationToken))
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        // Share the offer lock with task edits, offer closure and other applicants.
        var offer = await database.Offers.FromSql($"""
            SELECT offers.* FROM offers
            JOIN tasks ON offers."OfferId" = tasks."OfferId"
            WHERE tasks."TaskId" = {taskId}
            FOR UPDATE OF offers
            """).SingleOrDefaultAsync(cancellationToken);

        if (offer is null || offer.Status != Offer.Open ||
            await database.Employers.AnyAsync(item => item.UserId == offer.EmployerId && item.IsDemo, cancellationToken))
        {
            return OfferErrors.NotFound();
        }

        var applications = database.Applications.Where(item => item.TaskId == taskId);
        if (await applications.AnyAsync(item => item.StudentId == accountId, cancellationToken))
        {
            return Results.Conflict(new ApiError("ALREADY_APPLIED", "Już aplikujesz na to zadanie."));
        }

        if (offer.ApplicationLimit is { } limit && await applications.CountAsync(cancellationToken) >= limit)
        {
            return Results.Conflict(new ApiError("APPLICATION_LIMIT_REACHED", "Limit aplikacji został osiągnięty."));
        }

        var application = new Application
        {
            ApplicationId = Guid.NewGuid(), StudentId = accountId!.Value, TaskId = taskId, AppliedAt = DateTime.UtcNow
        };
        database.Applications.Add(application);
        await database.SaveChangesAsync(cancellationToken);
        var saved = await database.Applications.AsNoTracking().WithSummary().SingleAsync(
            item => item.ApplicationId == application.ApplicationId, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/applications/{application.ApplicationId}", ApplicationResponses.Summary(saved));
    }

    private static async Task<IResult> Mine(
        int? page, int? pageSize, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (!await database.Students.AnyAsync(student => student.UserId == accountId, cancellationToken))
        {
            return OfferErrors.Forbidden();
        }

        return await List(database.Applications.AsNoTracking().Where(item => item.StudentId == accountId).WithSummary(),
            page, pageSize, ApplicationResponses.Summary, cancellationToken);
    }

    private static async Task<IResult> EmployerList(
        Guid? offerId, string? status, string? sort, string? direction, int? page, int? pageSize,
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        if (status is not (null or Application.NotStarted or Application.InProgress or Application.SubmittedForReview or Application.ProcessFinished))
        {
            return OfferErrors.Validation(new() { ["status"] = ["Nieprawidłowy status aplikacji."] });
        }

        var query = database.Applications.AsNoTracking()
            .Where(item => item.Task.Offer.EmployerId == employerId &&
                (offerId == null || item.Task.OfferId == offerId) && (status == null || item.Status == status))
            .WithSummary().Include(item => item.Student).ThenInclude(student => student.Account);
        if (!TrySort(query, sort, direction, out var ordered, out var sortError))
        {
            return sortError!;
        }

        var errors = OfferErrors.ValidatePage(page, pageSize);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        return await OfferQueries.Paginate(ordered, page ?? 1, OfferErrors.PageSize(pageSize),
            ApplicationResponses.Employer, cancellationToken);
    }

    /// <summary>
    /// Sortowanie przed paginacją. Brak oceny i brak czasu wykonania nie są traktowane jako 0:
    /// takie zgłoszenia zawsze lądują na końcu. Ostatni klucz to ApplicationId, żeby strony się nie mieszały.
    /// </summary>
    private static bool TrySort(
        IQueryable<Application> query, string? sort, string? direction,
        out IOrderedQueryable<Application> ordered, out IResult? error)
    {
        var key = string.IsNullOrWhiteSpace(sort) ? "appliedAt" : sort;
        if (direction is not (null or "asc" or "desc"))
        {
            ordered = query.OrderBy(item => item.ApplicationId);
            error = OfferErrors.Validation(new() { ["direction"] = ["Dozwolone wartości: asc, desc."] });
            return false;
        }

        var descending = direction == "desc" || (direction is null && key is "result" or "appliedAt");
        switch (key)
        {
            case "result":
                ordered = query.OrderBy(item => item.Submission == null || item.Submission.Evaluation == null);
                ordered = descending
                    ? ordered.ThenByDescending(item => item.Submission!.Evaluation!.PercentageResult)
                    : ordered.ThenBy(item => item.Submission!.Evaluation!.PercentageResult);
                break;
            case "appliedAt":
                ordered = descending
                    ? query.OrderByDescending(item => item.AppliedAt)
                    : query.OrderBy(item => item.AppliedAt);
                break;
            case "duration":
                ordered = query.OrderBy(item => item.StartedAt == null || item.SubmittedAt == null);
                ordered = descending
                    ? ordered.ThenByDescending(item => item.SubmittedAt!.Value - item.StartedAt!.Value)
                    : ordered.ThenBy(item => item.SubmittedAt!.Value - item.StartedAt!.Value);
                break;
            case "status":
                ordered = descending
                    ? query.OrderByDescending(item =>
                        item.Status == Application.NotStarted ? 0 :
                        item.Status == Application.InProgress ? 1 :
                        item.Status == Application.SubmittedForReview ? 2 : 3)
                    : query.OrderBy(item =>
                        item.Status == Application.NotStarted ? 0 :
                        item.Status == Application.InProgress ? 1 :
                        item.Status == Application.SubmittedForReview ? 2 : 3);
                ordered = ordered.ThenByDescending(item => item.AppliedAt);
                break;
            case "name":
                ordered = descending
                    ? query.OrderByDescending(item => item.Student.Account.LastName)
                        .ThenByDescending(item => item.Student.Account.FirstName)
                    : query.OrderBy(item => item.Student.Account.LastName)
                        .ThenBy(item => item.Student.Account.FirstName);
                break;
            default:
                ordered = query.OrderBy(item => item.ApplicationId);
                error = OfferErrors.Validation(new()
                {
                    ["sort"] = ["Dozwolone wartości: result, appliedAt, duration, status, name."]
                });
                return false;
        }

        ordered = ordered.ThenBy(item => item.ApplicationId);
        error = null;
        return true;
    }

    private static async Task<IResult> List(
        IQueryable<Application> query, int? page, int? pageSize, Func<Application, object> map,
        CancellationToken cancellationToken)
    {
        var errors = OfferErrors.ValidatePage(page, pageSize);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        return await OfferQueries.Paginate(query.OrderByDescending(item => item.AppliedAt).ThenBy(item => item.ApplicationId),
            page ?? 1, OfferErrors.PageSize(pageSize), map, cancellationToken);
    }

    private static async Task<IResult> Get(
        Guid applicationId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        var application = await database.Applications.AsNoTracking().VisibleTo(accountId.Value).WithSummary()
            .Include(item => item.Task).ThenInclude(task => task.Materials)
            .SingleOrDefaultAsync(item => item.ApplicationId == applicationId, cancellationToken);
        return application is null ? OfferErrors.NotFound() : Results.Ok(ApplicationResponses.Detail(application));
    }

    private static async Task<IResult> Start(
        Guid applicationId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var application = await ApplicationQueries.LockStudentApplication(
            applicationId, accountId.Value, database, cancellationToken);
        if (application is null)
        {
            return OfferErrors.NotFound();
        }

        if (application.Status != Application.NotStarted)
        {
            return OfferErrors.InvalidState("Zadanie zostało już rozpoczęte.");
        }

        var now = DateTime.UtcNow;
        if (application.Task.Deadline is { } deadline && now >= deadline)
        {
            return OfferErrors.InvalidState("Upłynął termin oddania zadania.");
        }

        var endOfLimit = now.AddMinutes(application.Task.TimeLimitMinutes);
        application.StartedAt = now;
        application.EndsAt = application.Task.Deadline is { } due && due < endOfLimit ? due : endOfLimit;
        application.Status = Application.InProgress;
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new
        {
            application.ApplicationId, application.Status, application.StartedAt, application.EndsAt,
            application.Task.DetailedDescription
        });
    }

    private static async Task<IResult> SetNextStage(
        Guid applicationId, NextStageRequest request, ClaimsPrincipal principal,
        PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        if (request.Invited is null)
        {
            return OfferErrors.Validation(new() { ["invited"] = ["Podaj decyzję o zaproszeniu."] });
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var application = await ApplicationQueries.LockEmployerApplication(
            applicationId, employerId.Value, database, cancellationToken);
        if (application is null)
        {
            return OfferErrors.NotFound();
        }

        if (application.Status != Application.ProcessFinished)
        {
            return OfferErrors.InvalidState("Najpierw wystaw ocenę zgłoszenia.");
        }

        application.InvitedToNextStage = request.Invited.Value;
        application.NextStageUpdatedAt = DateTime.UtcNow;
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(new { application.ApplicationId, application.InvitedToNextStage, UpdatedAt = application.NextStageUpdatedAt });
    }
}

internal sealed record NextStageRequest(bool? Invited);
