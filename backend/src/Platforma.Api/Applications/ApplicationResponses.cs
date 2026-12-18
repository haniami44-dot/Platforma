using Platforma.Api.Offers;

namespace Platforma.Api.Applications;

internal static class ApplicationResponses
{
    public static object Summary(Application item) => new
    {
        item.ApplicationId, item.TaskId, TaskTitle = item.Task.Title,
        item.Task.OfferId, OfferTitle = item.Task.Offer.Title, item.Task.Offer.Employer.CompanyName,
        item.Status, item.AppliedAt, item.StartedAt, item.EndsAt, item.SubmittedAt,
        IsLate = item.Submission?.IsLate, SubmissionId = item.Submission?.SubmissionId, item.InvitedToNextStage,
        Evaluation = Result(item)
    };

    public static object Detail(Application item) => new
    {
        item.ApplicationId, item.TaskId, TaskTitle = item.Task.Title,
        item.Task.OfferId, OfferTitle = item.Task.Offer.Title, item.Task.Offer.Employer.CompanyName,
        item.Status, item.AppliedAt, item.StartedAt, item.EndsAt, item.SubmittedAt,
        IsLate = item.Submission?.IsLate, SubmissionId = item.Submission?.SubmissionId, item.InvitedToNextStage,
        Evaluation = Result(item),
        Task = new
        {
            item.Task.PreliminaryDescription, item.Task.TimeLimitMinutes, item.Task.Deadline,
            item.Task.ResponseFormat, item.Task.MaxFileSizeBytes, RecruitmentTask.MaxFiles, item.Task.PassThreshold
        },
        DetailedDescription = item.StartedAt is null ? null : item.Task.DetailedDescription,
        Materials = item.StartedAt is null
            ? []
            : item.Task.Materials.OrderBy(file => file.UploadedAt).ThenBy(file => file.MaterialId)
                .Select(file => new { file.MaterialId, file.FileName, file.ContentType, file.FileSizeBytes })
    };

    public static object Employer(Application item) => new
    {
        item.ApplicationId,
        Student = new { item.Student.Account.FirstName, item.Student.Account.LastName, item.Student.Account.Email },
        item.Task.OfferId, OfferTitle = item.Task.Offer.Title, TaskTitle = item.Task.Title,
        item.Status, item.AppliedAt, item.StartedAt, item.SubmittedAt, item.InvitedToNextStage,
        IsLate = item.Submission?.IsLate, SubmissionId = item.Submission?.SubmissionId,
        PercentageResult = item.Submission?.Evaluation?.PercentageResult
    };

    public static object Submission(Submission item) => new
    {
        item.SubmissionId, item.ApplicationId, item.Description, item.Link, item.SubmittedAt, item.IsLate,
        item.Application.Status,
        Attachments = item.Attachments.OrderBy(file => file.UploadedAt).ThenBy(file => file.AttachmentId)
            .Select(file => new { file.AttachmentId, file.FileName, file.ContentType, file.FileSizeBytes })
    };

    private static object? Result(Application item) => item.Submission?.Evaluation is { } evaluation
        ? new { evaluation.PercentageResult, evaluation.IsPassed }
        : null;
}
