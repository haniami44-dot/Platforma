using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Data;

namespace Platforma.Api.Users;

internal static class StudentSkillEndpoints
{
    public static void Map(RouteGroupBuilder student)
    {
        student.MapGet("/skills", Get);
        student.MapPut("/skills", Put);
    }

    private static async Task<IResult> Get(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var studentId = UserEndpoints.UserId(principal)!.Value;
        return await database.Students.AnyAsync(student => student.UserId == studentId, cancellationToken)
            ? await ReadSkills(studentId, database, cancellationToken)
            : ProfileNotFound();
    }

    private static async Task<IResult> Put(
        StudentSkillsRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var studentId = UserEndpoints.UserId(principal)!.Value;
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);

        // Serialize full replacements for the same student, including empty lists.
        var student = await database.Students.FromSql($"""
            SELECT * FROM students WHERE "UserId" = {studentId} FOR UPDATE
            """).SingleOrDefaultAsync(cancellationToken);
        if (student is null)
        {
            return ProfileNotFound();
        }

        if (request.Items is null)
        {
            return InvalidItems("Podaj listę umiejętności.");
        }

        var requested = new Dictionary<Guid, int>();
        foreach (var item in request.Items)
        {
            if (item?.SkillId is not Guid skillId || skillId == Guid.Empty ||
                item.DeclaredLevel is not (>= 0 and <= 3) ||
                !requested.TryAdd(skillId, item.DeclaredLevel.Value))
            {
                return InvalidItems("Podaj każdą umiejętność raz i ustaw poziom od 0 do 3.");
            }
        }

        var ids = requested.Keys.ToArray();
        if (ids.Length > 0 &&
            await database.Skills.CountAsync(skill => ids.Contains(skill.SkillId), cancellationToken) != ids.Length)
        {
            return InvalidItems("Lista zawiera umiejętność spoza katalogu.");
        }

        var existing = await database.StudentSkills.Where(item => item.StudentId == studentId)
            .ToListAsync(cancellationToken);
        foreach (var skill in existing)
        {
            if (requested.Remove(skill.SkillId, out var level))
            {
                skill.DeclaredLevel = level;
            }
            else
            {
                database.StudentSkills.Remove(skill);
            }
        }
        database.StudentSkills.AddRange(requested.Select(item => new StudentSkill
        {
            StudentId = studentId, SkillId = item.Key, DeclaredLevel = item.Value
        }));

        await database.SaveChangesAsync(cancellationToken);
        var response = await ReadSkills(studentId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return response;
    }

    private static async Task<IResult> ReadSkills(
        Guid studentId, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var declared = await (
            from declaration in database.StudentSkills
            join skill in database.Skills on declaration.SkillId equals skill.SkillId
            join category in database.Categories on skill.CategoryId equals category.CategoryId
            where declaration.StudentId == studentId
            select new { skill.SkillId, skill.Name, Category = category.Name, declaration.DeclaredLevel }
        ).ToListAsync(cancellationToken);

        var evidence = await (
            from item in database.SkillEvidence
            join skill in database.Skills on item.SkillId equals skill.SkillId
            join category in database.Categories on skill.CategoryId equals category.CategoryId
            join task in database.Tasks on item.TaskId equals task.TaskId
            where item.StudentId == studentId
            orderby task.Title, item.TaskId
            select new { skill.SkillId, skill.Name, Category = category.Name, item.TaskId, task.Title, item.Score }
        ).ToListAsync(cancellationToken);

        var items = declared.Select(item => item.SkillId).Union(evidence.Select(item => item.SkillId))
            .Select(skillId =>
            {
                var declaration = declared.FirstOrDefault(item => item.SkillId == skillId);
                var sample = declaration is null
                    ? evidence.First(item => item.SkillId == skillId)
                    : null;
                var name = declaration?.Name ?? sample!.Name;
                var category = declaration?.Category ?? sample!.Category;
                var tasks = evidence.Where(item => item.SkillId == skillId)
                    .Select(item => new { item.TaskId, item.Title, item.Score }).ToList();
                return new
                {
                    SkillId = skillId,
                    Name = name,
                    Category = category,
                    DeclaredLevel = declaration is null ? (int?)null : declaration.DeclaredLevel,
                    AverageScore = tasks.Count == 0 ? (decimal?)null : SkillScores.Average(tasks.Select(item => item.Score).ToList()),
                    EvaluatedTasksCount = tasks.Count,
                    Tasks = tasks
                };
            })
            .OrderBy(item => item.Name, StringComparer.CurrentCulture)
            .ThenBy(item => item.SkillId)
            .ToList();

        return Results.Ok(new { Items = items });
    }

    private static IResult ProfileNotFound() =>
        Results.NotFound(new ApiError("NOT_FOUND", "Nie znaleziono profilu studenta."));

    private static IResult InvalidItems(string message) =>
        Results.BadRequest(new ApiError("VALIDATION_ERROR", "Niepoprawne dane.",
            new Dictionary<string, string[]> { ["items"] = [message] }));
}

internal sealed record StudentSkillsRequest(StudentSkillRequest?[]? Items);

internal sealed record StudentSkillRequest(Guid? SkillId, int? DeclaredLevel);
