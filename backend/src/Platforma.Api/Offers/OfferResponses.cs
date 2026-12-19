using System.Text.Json.Serialization;

namespace Platforma.Api.Offers;

internal sealed record TaskPreview(
    Guid TaskId,
    string Title,
    string PreliminaryDescription,
    int TimeLimitMinutes,
    DateTime? Deadline,
    string[] ResponseFormat,
    long MaxFileSizeBytes,
    int MaxFiles,
    int PassThreshold,
    IEnumerable<SkillSummary> Skills,
    IEnumerable<CriterionResponse> RubricPreview,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? DetailedDescription,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] string? GraderNote);

internal sealed record SkillSummary(Guid SkillId, string Name);

internal sealed record CriterionResponse(
    Guid CriterionId, string Name, string Description, int Weight, int SortOrder, Guid? SkillId,
    IEnumerable<LevelResponse> Levels);

internal sealed record LevelResponse(
    int LevelNumber, string Description,
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)] Guid? CriterionLevelId);

internal static class OfferResponses
{
    public static object Public(OfferWithCounts row)
    {
        var offer = row.Offer;
        return new
        {
            offer.OfferId, offer.Title, offer.Description, offer.Position, offer.City,
            offer.WorkMode, offer.WorkDimension, offer.Status, offer.ApplicationLimit,
            row.ApplicationsCount,
            ApplicationLimitReached = row.ApplicationsCount >= offer.ApplicationLimit,
            offer.CreatedAt,
            Employer = new { offer.Employer.CompanyName, row.HasLogo },
            Category = offer.Category is null ? null : new { offer.Category.CategoryId, offer.Category.Name },
            offer.DraftSkillIds,
            TaskPreview = offer.Task is null ? null : Preview(offer.Task)
        };
    }

    public static object Employer(OfferWithCounts row)
    {
            var offer = row.Offer;
            return new
        {
            offer.OfferId, offer.Title, offer.Status, offer.ApplicationLimit,
            row.ApplicationsCount, row.ToReviewCount,
            offer.CreatedAt, offer.UpdatedAt,
            Task = offer.Task is null ? null : new { offer.Task.TaskId, offer.Task.Title, offer.Task.Deadline }
        };
    }

    public static TaskPreview Preview(RecruitmentTask task, bool includeDetailedDescription = false) => new(
        task.TaskId, task.Title, task.PreliminaryDescription, task.TimeLimitMinutes, task.Deadline,
        task.ResponseFormat, task.MaxFileSizeBytes, RecruitmentTask.MaxFiles, task.PassThreshold,
        task.Skills.OrderBy(item => item.Skill.Name).Select(item => new SkillSummary(item.SkillId, item.Skill.Name)),
        Criteria(task, includeLevelIds: false),
        includeDetailedDescription ? task.DetailedDescription : null,
        includeDetailedDescription ? task.GraderNote : null);

    public static IEnumerable<CriterionResponse> Criteria(RecruitmentTask task, bool includeLevelIds) =>
        task.Criteria.OrderBy(item => item.SortOrder).ThenBy(item => item.CriterionId).Select(item =>
            new CriterionResponse(item.CriterionId, item.Name, item.Description, item.Weight, item.SortOrder, item.SkillId,
                item.Levels.OrderBy(level => level.LevelNumber).Select(level =>
                    new LevelResponse(level.LevelNumber, level.Description,
                        includeLevelIds ? level.CriterionLevelId : null))));
}
