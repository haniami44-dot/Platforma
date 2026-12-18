using Platforma.Api.Data;
using Platforma.Api.Offers;

namespace Platforma.Api.Applications;

internal sealed class Application
{
    public const string NotStarted = "NotStarted";
    public const string InProgress = "InProgress";
    public const string SubmittedForReview = "SubmittedForReview";
    public const string ProcessFinished = "ProcessFinished";

    public Guid ApplicationId { get; init; }
    public Guid StudentId { get; init; }
    public StudentProfile Student { get; init; } = null!;
    public Guid TaskId { get; init; }
    public RecruitmentTask Task { get; init; } = null!;
    public string Status { get; set; } = NotStarted;
    public DateTime AppliedAt { get; init; }
    public DateTime? StartedAt { get; set; }
    public DateTime? EndsAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public bool InvitedToNextStage { get; set; }
    public DateTime? NextStageUpdatedAt { get; set; }
    public Submission? Submission { get; set; }
}

internal sealed class Submission
{
    public Guid SubmissionId { get; init; }
    public Guid ApplicationId { get; init; }
    public Application Application { get; init; } = null!;
    public string? Description { get; init; }
    public string? Link { get; init; }
    public DateTime SubmittedAt { get; init; }
    public bool IsLate { get; init; }
    public List<Attachment> Attachments { get; init; } = [];
    public Evaluation? Evaluation { get; set; }
}

internal sealed class Attachment
{
    public Guid AttachmentId { get; init; }
    public Guid SubmissionId { get; init; }
    public string FileName { get; init; } = "";
    public string ContentType { get; init; } = "";
    public long FileSizeBytes { get; init; }
    public DateTime UploadedAt { get; init; }
    public AttachmentContent Content { get; init; } = null!;
}

// Keep binary data out of attachment metadata queries. Storing both in PostgreSQL
// also makes final submission and upload atomic.
internal sealed class AttachmentContent
{
    public Guid AttachmentId { get; init; }
    public byte[] Bytes { get; init; } = [];
}

internal sealed class Evaluation
{
    public Guid EvaluationId { get; init; }
    public Guid SubmissionId { get; init; }
    public Guid EvaluatorId { get; init; }
    public decimal PercentageResult { get; init; }
    public bool IsPassed { get; init; }
    public string? Feedback { get; init; }
    public DateTime EvaluatedAt { get; init; }
    public List<CriterionEvaluation> Criteria { get; init; } = [];
}

/// <summary>
/// Jedna obserwacja skilla z jednego ocenionego zgłoszenia.
/// Wynik to średnia kryteriów przypisanych do skilla, bez wag.
/// </summary>
internal sealed class StudentSkillEvidence
{
    public Guid ApplicationId { get; init; }
    public Guid SkillId { get; init; }
    public Guid StudentId { get; init; }
    public Guid TaskId { get; init; }
    public decimal Score { get; init; }
    public DateTime CreatedAt { get; init; }
}

internal sealed class CriterionEvaluation
{
    public Guid CriterionEvaluationId { get; init; }
    public Guid EvaluationId { get; init; }
    public Guid CriterionId { get; init; }
    public RubricCriterion Criterion { get; init; } = null!;
    public Guid CriterionLevelId { get; init; }
    public CriterionLevel Level { get; init; } = null!;
    public string? Comment { get; init; }
}
