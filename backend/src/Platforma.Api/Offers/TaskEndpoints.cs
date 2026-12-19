using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Offers;

internal static class TaskEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/offers/{offerId:guid}/task", GetByOffer);
        app.MapPost("/api/offers/{offerId:guid}/task", Create).RequireAuthorization();

        var tasks = app.MapGroup("/api/tasks/{taskId:guid}");
        tasks.MapGet("", Get);
        tasks.MapPut("", Update).RequireAuthorization();
        tasks.MapGet("/rubric", GetRubric);
        tasks.MapPut("/rubric", SaveRubric).RequireAuthorization();
    }

    private static async Task<IResult> GetByOffer(
        Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var viewerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        var task = await VisibleTasks(viewerId, database).SingleOrDefaultAsync(item => item.OfferId == offerId, cancellationToken);
        return task is null ? OfferErrors.NotFound() : Results.Ok(OfferResponses.Preview(task));
    }

    private static async Task<IResult> Get(
        Guid taskId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var viewerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        var task = await VisibleTasks(viewerId, database).SingleOrDefaultAsync(item => item.TaskId == taskId, cancellationToken);
        return task is null ? OfferErrors.NotFound() : Results.Ok(OfferResponses.Preview(task, task.Offer.EmployerId == viewerId));
    }

    private static async Task<IResult> GetRubric(
        Guid taskId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var viewerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        var task = await VisibleTasks(viewerId, database).SingleOrDefaultAsync(item => item.TaskId == taskId, cancellationToken);
        return task is null ? OfferErrors.NotFound() : RubricResponse(task, task.Offer.EmployerId == viewerId);
    }

    private static async Task<IResult> Create(
        Guid offerId, TaskRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOwnedOffer(offerId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        if (await database.Tasks.AnyAsync(task => task.OfferId == offerId, cancellationToken))
        {
            return Results.Conflict(new ApiError("TASK_ALREADY_EXISTS", "Oferta ma już zadanie."));
        }

        request = request with { SkillIds = request.SkillIds ?? offer.DraftSkillIds };
        var errors = await Validate(request, database, [], cancellationToken);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var now = DateTime.UtcNow;
        var task = new RecruitmentTask { TaskId = Guid.NewGuid(), OfferId = offerId, CreatedAt = now };
        database.Tasks.Add(task);
        Apply(task, request, database);
        offer.DraftSkillIds = [];
        offer.UpdatedAt = task.UpdatedAt;
        await database.SaveChangesAsync(cancellationToken);
        var saved = await LoadPreview(task.TaskId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/tasks/{task.TaskId}", OfferResponses.Preview(saved, includeDetailedDescription: true));
    }

    private static async Task<IResult> Update(
        Guid taskId, TaskRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOfferForTask(taskId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        if (await OfferQueries.ApplicationCount(offer.OfferId, database, cancellationToken) > 0)
        {
            return OfferErrors.InvalidState("Zadanie ma już aplikacje i nie można go edytować.");
        }

        var task = await database.Tasks.Include(item => item.Skills).SingleAsync(item => item.TaskId == taskId, cancellationToken);
        var keptSkillIds = task.Skills.Select(skill => skill.SkillId).ToArray();
        if (request.SkillIds is null)
        {
            request = request with
            {
                SkillIds = keptSkillIds,
                RequiredLevels = request.RequiredLevels ?? task.Skills
                    .Where(skill => skill.RequiredLevel.HasValue)
                    .Select(skill => new RequiredSkillLevel(skill.SkillId, skill.RequiredLevel)).ToArray()
            };
        }
        var errors = await Validate(request, database, keptSkillIds, cancellationToken);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        Apply(task, request, database);
        offer.UpdatedAt = task.UpdatedAt;
        await database.SaveChangesAsync(cancellationToken);
        var saved = await LoadPreview(taskId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(OfferResponses.Preview(saved, includeDetailedDescription: true));
    }

    private static async Task<IResult> SaveRubric(
        Guid taskId, RubricRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOfferForTask(taskId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        if (await OfferQueries.ApplicationCount(offer.OfferId, database, cancellationToken) > 0)
        {
            return OfferErrors.InvalidState("Zadanie ma już aplikacje i nie można edytować rubryki.");
        }

        var errors = ValidateRubric(request);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var task = await database.Tasks.Include(item => item.Criteria).Include(item => item.Skills)
            .SingleAsync(item => item.TaskId == taskId, cancellationToken);
        var allowedSkills = task.Skills.Select(item => item.SkillId).ToHashSet();
        for (var index = 0; index < request.Criteria!.Length; index++)
        {
            var skillId = request.Criteria[index]!.SkillId;
            if (skillId is { } id && !allowedSkills.Contains(id))
            {
                errors[$"criteria[{index}].skillId"] = ["Umiejętność musi należeć do tego zadania."];
            }
        }

        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        database.RemoveRange(task.Criteria);
        database.AddRange(request.Criteria.Select(input =>
        {
            var id = Guid.NewGuid();
            return new RubricCriterion
            {
                CriterionId = id,
                TaskId = taskId,
                Name = input!.Name!.Trim(),
                Description = input.Description?.Trim() ?? "",
                Weight = input.Weight!.Value,
                SortOrder = input.SortOrder,
                SkillId = input.SkillId,
                Levels = input.Levels!.Select(level => new CriterionLevel
                {
                    CriterionLevelId = Guid.NewGuid(),
                    CriterionId = id,
                    LevelNumber = level!.LevelNumber!.Value,
                    Description = level.Description!.Trim()
                }).ToList()
            };
        }));
        task.UpdatedAt = DateTime.UtcNow;
        offer.UpdatedAt = task.UpdatedAt;
        await database.SaveChangesAsync(cancellationToken);
        var saved = await LoadPreview(taskId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return RubricResponse(saved, includeLevelIds: true);
    }

    private static IQueryable<RecruitmentTask> VisibleTasks(Guid? viewerId, PlatformaDbContext database) =>
        database.Tasks.AsNoTracking().Include(task => task.Offer).WithPreview()
            .Where(item => (item.Offer.Status == Offer.Open && !item.Offer.Employer.IsDemo) || item.Offer.EmployerId == viewerId);

    private static Task<RecruitmentTask> LoadPreview(
        Guid taskId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Tasks.AsNoTracking().WithPreview().SingleAsync(item => item.TaskId == taskId, cancellationToken);

    private static IResult RubricResponse(RecruitmentTask task, bool includeLevelIds) =>
        Results.Ok(new { task.TaskId, Criteria = OfferResponses.Criteria(task, includeLevelIds) });

    private static async Task<Dictionary<string, string[]>> Validate(
        TaskRequest request, PlatformaDbContext database, IReadOnlyCollection<Guid> keptSkillIds,
        CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>();
        OfferErrors.Require(errors, "title", request.Title);
        OfferErrors.Require(errors, "preliminaryDescription", request.PreliminaryDescription);
        OfferErrors.Require(errors, "detailedDescription", request.DetailedDescription);

        if (request.PassThreshold is null or < 0 or > 100)
        {
            errors["passThreshold"] = ["Podaj próg od 0 do 100."];
        }

        if (request.TimeLimitMinutes is null or <= 0)
        {
            errors["timeLimitMinutes"] = ["Limit czasu musi być dodatni."];
        }

        if (request.ResponseFormat is not { Length: > 0 } ||
            request.ResponseFormat.Any(format => !SubmissionFiles.AllowedFormats.Contains(format)))
        {
            errors["responseFormat"] = ["Wybierz co najmniej jeden dozwolony format."];
        }

        if (request.MaxFileSizeBytes is < 1 or > RecruitmentTask.DefaultMaxFileSize)
        {
            errors["maxFileSizeBytes"] = ["Limit pliku musi mieścić się w zakresie 1–10485760 bajtów."];
        }

        var skillIds = (request.SkillIds ?? []).Distinct().ToArray();
        if (await ValidateSkills(skillIds, keptSkillIds, database, cancellationToken) is { } skillError)
        {
            errors["skillIds"] = [skillError];
        }

        var levels = request.RequiredLevels ?? [];
        if (levels.Any(level => level is null || !skillIds.Contains(level.SkillId) ||
            level.RequiredLevel is null or < 0 or > 3) ||
            levels.Select(level => level?.SkillId).Distinct().Count() != levels.Length)
        {
            errors["requiredLevels"] = ["Podaj najwyżej jeden poziom od 0 do 3 dla każdej wybranej umiejętności."];
        }

        return errors;
    }

    internal static async Task<string?> ValidateSkills(
        Guid[] skillIds, IReadOnlyCollection<Guid> keptSkillIds, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        if (skillIds.Length == 0) return null;

        var known = await database.Skills.AsNoTracking()
            .Where(skill => skillIds.Contains(skill.SkillId))
            .Select(skill => new { skill.SkillId, skill.IsSelectable })
            .ToListAsync(cancellationToken);
        if (known.Count != skillIds.Length) return "Niektóre umiejętności nie istnieją.";
        return known.Any(skill => !skill.IsSelectable && !keptSkillIds.Contains(skill.SkillId))
            ? "Wybrane umiejętności nie są dostępne w katalogu."
            : null;
    }

    private static void Apply(RecruitmentTask task, TaskRequest request, PlatformaDbContext database)
    {
        task.Title = request.Title!.Trim();
        task.PreliminaryDescription = request.PreliminaryDescription!.Trim();
        task.DetailedDescription = request.DetailedDescription!.Trim();
        task.GraderNote = string.IsNullOrWhiteSpace(request.GraderNote) ? null : request.GraderNote.Trim();
        task.PassThreshold = request.PassThreshold!.Value;
        task.TimeLimitMinutes = request.TimeLimitMinutes!.Value;
        task.Deadline = request.Deadline?.UtcDateTime;
        task.ResponseFormat = request.ResponseFormat!.Distinct().ToArray();
        task.MaxFileSizeBytes = request.MaxFileSizeBytes ?? RecruitmentTask.DefaultMaxFileSize;
        task.UpdatedAt = DateTime.UtcNow;

        var skillIds = (request.SkillIds ?? []).ToHashSet();
        var levels = (request.RequiredLevels ?? []).ToDictionary(level => level!.SkillId, level => level!.RequiredLevel);
        foreach (var existing in task.Skills.ToArray())
        {
            if (skillIds.Remove(existing.SkillId))
            {
                existing.RequiredLevel = levels.GetValueOrDefault(existing.SkillId);
            }
            else
            {
                database.Remove(existing);
            }
        }

        database.AddRange(skillIds.Select(skillId => new TaskSkill
        {
            TaskId = task.TaskId,
            SkillId = skillId,
            RequiredLevel = levels.GetValueOrDefault(skillId)
        }));
    }

    private static Dictionary<string, string[]> ValidateRubric(RubricRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        if (request.Criteria is not { Length: > 0 } || request.Criteria.Any(item => item is null))
        {
            errors["criteria"] = ["Dodaj co najmniej jedno kryterium."];
            return errors;
        }

        for (var index = 0; index < request.Criteria.Length; index++)
        {
            var criterion = request.Criteria[index]!;
            var field = $"criteria[{index}]";
            OfferErrors.Require(errors, $"{field}.name", criterion.Name);
            if (criterion.Weight is null or < 1 or > 100)
            {
                errors[$"{field}.weight"] = ["Waga musi mieścić się w przedziale od 1 do 100."];
            }

            if (criterion.Levels is not { Length: 4 } ||
                !criterion.Levels.Select(level => level?.LevelNumber).Order().SequenceEqual(new int?[] { 0, 1, 2, 3 }) ||
                criterion.Levels.Any(level => string.IsNullOrWhiteSpace(level?.Description)))
            {
                errors[$"{field}.levels"] = ["Podaj opisy czterech poziomów o numerach 0, 1, 2 i 3."];
            }
        }

        if (request.Criteria.Sum(criterion => (long)(criterion!.Weight ?? 0)) != 100)
        {
            errors["criteria"] = ["Suma wag musi wynosić 100."];
        }

        return errors;
    }
}

internal sealed record TaskRequest(
    string? Title, string? PreliminaryDescription, string? DetailedDescription, int? PassThreshold,
    int? TimeLimitMinutes, DateTimeOffset? Deadline, string[]? ResponseFormat, long? MaxFileSizeBytes,
    Guid[]? SkillIds, RequiredSkillLevel?[]? RequiredLevels, string? GraderNote = null);

internal sealed record RequiredSkillLevel(Guid SkillId, int? RequiredLevel);
internal sealed record RubricRequest(CriterionRequest?[]? Criteria);
internal sealed record CriterionRequest(
    string? Name, string? Description, int? Weight, int SortOrder, LevelRequest?[]? Levels, Guid? SkillId);
internal sealed record LevelRequest(int? LevelNumber, string? Description);
