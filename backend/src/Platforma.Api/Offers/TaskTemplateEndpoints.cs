using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Offers;

internal static class TaskTemplateEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/task-templates", List).RequireAuthorization();
        app.MapPost("/api/offers/{offerId:guid}/task/from-template", Apply).RequireAuthorization();
    }

    private static async Task<IResult> List(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        if (await OfferQueries.ViewerId(principal, database, cancellationToken) is null)
        {
            return OfferErrors.Forbidden();
        }

        await TaskTemplateFiles.Ensure(database, cancellationToken);
        var templates = await database.TaskTemplates.AsNoTracking()
            .OrderBy(item => item.CategoryName).ThenBy(item => item.SortOrder)
            .ToListAsync(cancellationToken);
        var skills = await (
            from skill in database.Skills.AsNoTracking()
            join category in database.Categories.AsNoTracking() on skill.CategoryId equals category.CategoryId
            select new { skill.SkillId, skill.Name, skill.IsSelectable, Category = category.Name }
        ).ToListAsync(cancellationToken);
        var names = skills.ToDictionary(skill => skill.SkillId, skill => skill.Name);
        var files = await database.TaskTemplateFiles.AsNoTracking().ToListAsync(cancellationToken);

        return Results.Ok(new
        {
            templates = templates.Select(template =>
            {
                var criteria = TaskTemplateCatalog.Criteria(template);
                var skillIds = TaskTemplateCatalog.SkillIds(template);
                return new
                {
                    template.TemplateId,
                    template.CategoryName,
                    template.Title,
                    Context = template.Context,
                    Instructions = template.Instructions,
                    template.GraderNote,
                    template.TimeLimitMinutes,
                    template.PassThreshold,
                    template.ResponseFormat,
                    template.ChoosesLanguage,
                    Skills = skillIds.Select(id => new { skillId = id, name = names.GetValueOrDefault(id, "Umiejętność") }),
                    Criteria = criteria.Select(item => new
                    {
                        item.Name,
                        item.Description,
                        item.Weight,
                        item.SortOrder,
                        item.SkillId,
                        skillName = item.UseChosenLanguage
                            ? "Wybrany język"
                            : item.SkillId is { } skillId ? names.GetValueOrDefault(skillId) : null,
                        item.UseChosenLanguage,
                        Levels = item.Levels.Select((description, index) => new { levelNumber = index, description })
                    }),
                    Files = files.Where(file => file.TemplateId == template.TemplateId)
                        .Select(file => new { file.FileName, file.ContentType, fileSizeBytes = file.Bytes.LongLength })
                };
            }),
            languages = skills.Where(skill => skill.IsSelectable && skill.Category == "Języki obce")
                .OrderBy(skill => skill.Name)
                .Select(skill => new { skill.SkillId, skill.Name })
        });
    }

    private static async Task<IResult> Apply(
        Guid offerId, ApplyTemplateRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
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

        await TaskTemplateFiles.Ensure(database, cancellationToken);
        var template = await database.TaskTemplates.AsNoTracking()
            .SingleOrDefaultAsync(item => item.TemplateId == request.TemplateId, cancellationToken);
        if (template is null)
        {
            return OfferErrors.NotFound();
        }

        var criteria = TaskTemplateCatalog.Criteria(template);
        var skillIds = TaskTemplateCatalog.SkillIds(template).Concat(offer.DraftSkillIds).Distinct().ToList();
        Guid? languageId = null;
        if (template.ChoosesLanguage)
        {
            if (request.LanguageSkillId is null)
            {
                return OfferErrors.Validation(new() { ["languageSkillId"] = ["Wybierz język zadania."] });
            }

            languageId = request.LanguageSkillId;
            var language = await (
                from skill in database.Skills.AsNoTracking()
                join category in database.Categories.AsNoTracking() on skill.CategoryId equals category.CategoryId
                where skill.SkillId == languageId
                select new { skill.SkillId, skill.IsSelectable, category.Name }
            ).SingleOrDefaultAsync(cancellationToken);
            if (language is null || !language.IsSelectable || language.Name != "Języki obce")
            {
                return OfferErrors.Validation(new() { ["languageSkillId"] = ["Wybierz język dostępny w katalogu."] });
            }

            skillIds.Add(language.SkillId);
        }

        var known = await database.Skills.AsNoTracking()
            .Where(skill => skillIds.Contains(skill.SkillId))
            .Select(skill => new { skill.SkillId, skill.IsSelectable })
            .ToListAsync(cancellationToken);
        if (known.Count != skillIds.Distinct().Count() || known.Any(skill => !skill.IsSelectable))
        {
            return OfferErrors.Validation(new() { ["skillIds"] = ["Szablon używa umiejętności spoza katalogu."] });
        }

        var now = DateTime.UtcNow;
        var task = new RecruitmentTask { TaskId = Guid.NewGuid(), OfferId = offerId, CreatedAt = now };
        database.Tasks.Add(task);
        var taskRequest = new TaskRequest(
            template.Title, template.Context, template.Instructions, template.PassThreshold, template.TimeLimitMinutes,
            null, template.ResponseFormat, RecruitmentTask.DefaultMaxFileSize, skillIds.Distinct().ToArray(), [],
            template.GraderNote);
        TaskCopy.Apply(task, taskRequest, database);
        offer.DraftSkillIds = [];

        database.AddRange(criteria.Select(item =>
        {
            var id = Guid.NewGuid();
            var skillId = item.UseChosenLanguage ? languageId : item.SkillId;
            return new RubricCriterion
            {
                CriterionId = id,
                TaskId = task.TaskId,
                Name = item.Name,
                Description = item.Description,
                Weight = item.Weight,
                SortOrder = item.SortOrder,
                SkillId = skillId,
                Levels = item.Levels.Select((description, index) => new CriterionLevel
                {
                    CriterionLevelId = Guid.NewGuid(),
                    CriterionId = id,
                    LevelNumber = index,
                    Description = description
                }).ToList()
            };
        }));

        var files = await database.TaskTemplateFiles.AsNoTracking()
            .Where(file => file.TemplateId == template.TemplateId)
            .ToListAsync(cancellationToken);
        foreach (var file in files)
        {
            var materialId = Guid.NewGuid();
            database.TaskMaterials.Add(new TaskMaterial
            {
                MaterialId = materialId,
                TaskId = task.TaskId,
                FileName = file.FileName,
                ContentType = file.ContentType,
                FileSizeBytes = file.Bytes.LongLength,
                UploadedAt = now,
                Content = new TaskMaterialContent { MaterialId = materialId, Bytes = file.Bytes }
            });
        }

        offer.UpdatedAt = task.UpdatedAt;
        await database.SaveChangesAsync(cancellationToken);
        var saved = await database.Tasks.AsNoTracking().WithPreview()
            .SingleAsync(item => item.TaskId == task.TaskId, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/tasks/{task.TaskId}", OfferResponses.Preview(saved, includeDetailedDescription: true));
    }
}

internal sealed record ApplyTemplateRequest(Guid TemplateId, Guid? LanguageSkillId);

/// <summary>Wspólne zapisanie pól zadania. Zostaje w tym pliku, żeby nie otwierać TaskEndpoints.</summary>
internal static class TaskCopy
{
    public static void Apply(RecruitmentTask task, TaskRequest request, PlatformaDbContext database)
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
        database.AddRange((request.SkillIds ?? []).Distinct().Select(skillId => new TaskSkill
        {
            TaskId = task.TaskId,
            SkillId = skillId
        }));
    }
}
