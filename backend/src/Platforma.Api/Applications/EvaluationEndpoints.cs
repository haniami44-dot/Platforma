using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Offers;
using Platforma.Api.Users;

namespace Platforma.Api.Applications;

internal static class EvaluationEndpoints
{
    public static void Map(WebApplication app)
    {
        var evaluations = app.MapGroup("/api/submissions/{submissionId:guid}/evaluation").RequireAuthorization();
        evaluations.MapGet("", Get);
        evaluations.MapPost("", Create);
    }

    private static async Task<IResult> Get(
        Guid submissionId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        var threshold = await database.Applications.AsNoTracking().VisibleTo(accountId.Value)
            .Where(item => item.Submission != null && item.Submission.SubmissionId == submissionId)
            .Select(item => (int?)item.Task.PassThreshold).SingleOrDefaultAsync(cancellationToken);
        if (threshold is null)
        {
            return OfferErrors.NotFound();
        }

        var evaluation = await database.Evaluations.AsNoTracking()
            .Include(item => item.Criteria).ThenInclude(item => item.Criterion)
            .Include(item => item.Criteria).ThenInclude(item => item.Level)
            .SingleOrDefaultAsync(item => item.SubmissionId == submissionId, cancellationToken);
        return evaluation is null ? OfferErrors.NotFound() : Results.Ok(Response(evaluation, threshold.Value));
    }

    private static async Task<IResult> Create(
        Guid submissionId, EvaluationRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        var applicationId = await database.Applications.AsNoTracking()
            .Where(item => item.Task.Offer.EmployerId == employerId &&
                item.Submission != null && item.Submission.SubmissionId == submissionId)
            .Select(item => (Guid?)item.ApplicationId).SingleOrDefaultAsync(cancellationToken);
        if (applicationId is null)
        {
            return OfferErrors.NotFound();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var application = await ApplicationQueries.LockEmployerApplication(
            applicationId.Value, employerId.Value, database, cancellationToken);
        if (application is null)
        {
            return OfferErrors.NotFound();
        }

        if (await database.Evaluations.AnyAsync(item => item.SubmissionId == submissionId, cancellationToken))
        {
            return Results.Conflict(new ApiError("EVALUATION_ALREADY_EXISTS", "Zgłoszenie zostało już ocenione."));
        }

        if (application.Status != Application.SubmittedForReview)
        {
            return OfferErrors.InvalidState("Zgłoszenie nie jest w stanie do oceny.");
        }

        var task = await database.Tasks.Include(item => item.Criteria).ThenInclude(item => item.Levels)
            .SingleAsync(item => item.TaskId == application.TaskId, cancellationToken);
        var (errors, scores) = Validate(request, task);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var id = Guid.NewGuid();
        var result = Math.Round(scores.Sum(item => item.Criterion.Weight * item.Level.LevelNumber) / 3m, 2);
        var evaluation = new Evaluation
        {
            EvaluationId = id, SubmissionId = submissionId, EvaluatorId = employerId.Value,
            PercentageResult = result, IsPassed = result >= task.PassThreshold, Feedback = Clean(request.Feedback),
            EvaluatedAt = DateTime.UtcNow,
            Criteria = scores.Select(item => new CriterionEvaluation
            {
                CriterionEvaluationId = Guid.NewGuid(), EvaluationId = id, CriterionId = item.Criterion.CriterionId,
                CriterionLevelId = item.Level.CriterionLevelId, Criterion = item.Criterion, Level = item.Level,
                Comment = Clean(item.Comment)
            }).ToList()
        };

        database.Evaluations.Add(evaluation);
        application.Status = Application.ProcessFinished;
        await database.SkillEvidence.Where(item => item.ApplicationId == application.ApplicationId)
            .ExecuteDeleteAsync(cancellationToken);
        var observedAt = evaluation.EvaluatedAt;
        database.SkillEvidence.AddRange(SkillScores.ForTask(
            scores.Select(item => (item.Criterion.SkillId, item.Level.LevelNumber))).Select(item =>
            new StudentSkillEvidence
            {
                ApplicationId = application.ApplicationId,
                SkillId = item.SkillId,
                StudentId = application.StudentId,
                TaskId = application.TaskId,
                Score = item.Score,
                CreatedAt = observedAt
            }));
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/submissions/{submissionId}/evaluation", Response(evaluation, task.PassThreshold));
    }

    private static (Dictionary<string, string[]> Errors, List<Score> Scores) Validate(
        EvaluationRequest request, RecruitmentTask task)
    {
        var errors = new Dictionary<string, string[]>();
        var scores = new List<Score>();
        if (request.Feedback?.Length > 2000)
        {
            errors["feedback"] = ["Informacja zwrotna może mieć maksymalnie 2000 znaków."];
        }

        var remaining = task.Criteria.ToDictionary(item => item.CriterionId);
        if (request.CriterionEvaluations is null || request.CriterionEvaluations.Length != remaining.Count || remaining.Count == 0)
        {
            errors["criterionEvaluations"] = ["Oceń każde kryterium dokładnie raz."];
            return (errors, scores);
        }

        for (var index = 0; index < request.CriterionEvaluations.Length; index++)
        {
            var input = request.CriterionEvaluations[index];
            var field = $"criterionEvaluations[{index}]";
            if (input is null || !remaining.Remove(input.CriterionId, out var criterion))
            {
                errors[$"{field}.criterionId"] = ["Kryterium nie należy do zadania lub zostało już ocenione."];
                continue;
            }

            var level = criterion.Levels.SingleOrDefault(item => item.CriterionLevelId == input.CriterionLevelId);
            if (level is null)
            {
                errors[$"{field}.criterionLevelId"] = ["Wybierz poziom należący do tego kryterium."];
                continue;
            }

            if (input.Comment?.Length > 200)
            {
                errors[$"{field}.comment"] = ["Komentarz może mieć maksymalnie 200 znaków."];
            }

            scores.Add(new Score(criterion, level, input.Comment));
        }

        return (errors, scores);
    }

    private static object Response(Evaluation evaluation, int passThreshold) => new
    {
        evaluation.EvaluationId, evaluation.SubmissionId, evaluation.PercentageResult, evaluation.IsPassed,
        PassThreshold = passThreshold, evaluation.Feedback, evaluation.EvaluatedAt,
        Criteria = evaluation.Criteria.OrderBy(item => item.Criterion.SortOrder).ThenBy(item => item.CriterionId)
            .Select(item => new
            {
                item.CriterionId, item.Criterion.Name, item.Criterion.Weight, item.Level.LevelNumber,
                LevelDescription = item.Level.Description,
                Contribution = Math.Round(item.Criterion.Weight * item.Level.LevelNumber / 3m, 2), item.Comment
            })
    };

    private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    private sealed record Score(RubricCriterion Criterion, CriterionLevel Level, string? Comment);
}

internal sealed record EvaluationRequest(CriterionEvaluationRequest?[]? CriterionEvaluations, string? Feedback);
internal sealed record CriterionEvaluationRequest(Guid CriterionId, Guid CriterionLevelId, string? Comment);
