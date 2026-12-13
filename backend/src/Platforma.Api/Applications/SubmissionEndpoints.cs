using System.Security.Claims;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Offers;
using Platforma.Api.Users;

namespace Platforma.Api.Applications;

internal static class SubmissionEndpoints
{
    public static void Map(WebApplication app)
    {
        var submissions = app.MapGroup("/api/applications/{applicationId:guid}/submission").RequireAuthorization();
        submissions.MapGet("", Get);
        submissions.MapPost("", Submit).Accepts<IFormCollection>("multipart/form-data");
        app.MapGet("/api/submissions/{submissionId:guid}/attachments/{attachmentId:guid}", Download)
            .RequireAuthorization();
    }

    private static async Task<IResult> Get(
        Guid applicationId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        var application = await database.Applications.AsNoTracking().VisibleTo(accountId.Value)
            .Include(item => item.Submission).ThenInclude(item => item!.Attachments)
            .SingleOrDefaultAsync(item => item.ApplicationId == applicationId, cancellationToken);
        return application?.Submission is { } submission
            ? Results.Ok(ApplicationResponses.Submission(submission))
            : OfferErrors.NotFound();
    }

    private static async Task<IResult> Submit(
        Guid applicationId, HttpRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var studentId = UserEndpoints.UserId(principal);
        var snapshot = await database.Applications.AsNoTracking().Include(item => item.Task).Include(item => item.Submission)
            .SingleOrDefaultAsync(item => item.ApplicationId == applicationId && item.StudentId == studentId, cancellationToken);
        if (SubmissionError(snapshot) is { } error)
        {
            return error;
        }

        if (request.HttpContext.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } maxBody)
        {
            maxBody.MaxRequestBodySize = SubmissionFiles.MaxRequestBytes;
        }

        if (request.ContentLength > SubmissionFiles.MaxRequestBytes)
        {
            return TooLarge();
        }

        if (!request.HasFormContentType || request.ContentType?.StartsWith("multipart/form-data", StringComparison.OrdinalIgnoreCase) != true)
        {
            return OfferErrors.Validation(new() { ["request"] = ["Użyj formularza multipart/form-data."] });
        }

        IFormCollection form;
        try
        {
            form = await request.ReadFormAsync(cancellationToken);
        }
        catch (BadHttpRequestException exception) when (exception.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            return TooLarge();
        }
        catch (InvalidDataException)
        {
            return OfferErrors.Validation(new() { ["request"] = ["Nieprawidłowy formularz zgłoszenia."] });
        }

        var description = Clean(form["description"]);
        var link = Clean(form["link"]);
        var errors = new Dictionary<string, string[]>();
        if (description?.Length > 10000)
        {
            errors["description"] = ["Odpowiedź może mieć maksymalnie 10000 znaków."];
        }

        if (link is not null && (link.Length > 2000 || !Uri.TryCreate(link, UriKind.Absolute, out var url) ||
            url.Scheme is not ("http" or "https") || string.IsNullOrEmpty(url.Host)))
        {
            errors["link"] = ["Podaj adres HTTP lub HTTPS do 2000 znaków."];
        }

        if (form.Files.Count > RecruitmentTask.MaxFiles || form.Files.Any(file => file.Name != "files"))
        {
            errors["files"] = ["Dodaj do trzech plików w polu files."];
        }

        if (description is null && link is null && form.Files.Count == 0)
        {
            errors["submission"] = ["Dodaj odpowiedź tekstową, link lub plik."];
        }

        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var id = Guid.NewGuid();
        var (fileError, attachments) = await SubmissionFiles.Read(form.Files, snapshot!.Task, id, cancellationToken);
        if (fileError is not null)
        {
            return fileError;
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var application = await ApplicationQueries.LockStudentApplication(
            applicationId, studentId!.Value, database, cancellationToken);
        if (SubmissionError(application) is { } stateError)
        {
            return stateError;
        }

        var now = DateTime.UtcNow;
        var submission = new Submission
        {
            SubmissionId = id, ApplicationId = applicationId, Application = application!,
            Description = description, Link = link, SubmittedAt = now, IsLate = now > application!.EndsAt!.Value,
            Attachments = attachments
        };
        application.Status = Application.SubmittedForReview;
        application.SubmittedAt = now;
        database.Submissions.Add(submission);
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/applications/{applicationId}/submission", ApplicationResponses.Submission(submission));
    }

    private static async Task<IResult> Download(
        Guid submissionId, Guid attachmentId, ClaimsPrincipal principal, HttpResponse response,
        PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        var file = await database.Applications.AsNoTracking().VisibleTo(accountId.Value)
            .Where(item => item.Submission != null && item.Submission.SubmissionId == submissionId)
            .SelectMany(item => item.Submission!.Attachments).Where(item => item.AttachmentId == attachmentId)
            .Select(item => new { item.FileName, item.ContentType, item.Content.Bytes })
            .SingleOrDefaultAsync(cancellationToken);
        if (file is null)
        {
            return OfferErrors.NotFound();
        }

        response.Headers.CacheControl = "private, no-store";
        response.Headers.XContentTypeOptions = "nosniff";
        return Results.File(file.Bytes, file.ContentType, file.FileName);
    }

    private static IResult? SubmissionError(Application? item)
    {
        if (item is null)
        {
            return OfferErrors.NotFound();
        }

        if (item.Submission is not null)
        {
            return Results.Conflict(new ApiError("SUBMISSION_ALREADY_EXISTS", "Zgłoszenie zostało już wysłane."));
        }

        return item.Status == Application.InProgress && item.EndsAt is not null
            ? null
            : OfferErrors.InvalidState("Najpierw rozpocznij zadanie.");
    }

    private static IResult TooLarge() => Results.Json(new ApiError("FILE_TOO_LARGE", "Formularz przekracza limit rozmiaru."),
        statusCode: StatusCodes.Status413PayloadTooLarge);

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
