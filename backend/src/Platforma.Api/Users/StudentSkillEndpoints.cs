using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Users;

internal static class StudentSkillEndpoints
{
    private const decimal ConfirmationThreshold = 70m;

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
        var evaluations =
            from application in database.Applications
            join submission in database.Submissions on application.ApplicationId equals submission.ApplicationId
            join evaluation in database.Evaluations on submission.SubmissionId equals evaluation.SubmissionId
            where application.StudentId == studentId
            from taskSkill in application.Task.Skills
            group new { taskSkill.RequiredLevel, evaluation.IsPassed, evaluation.PercentageResult } by taskSkill.SkillId into scores
            select new
            {
                SkillId = scores.Key,
                ConfirmedLevel = scores.Max(score =>
                    score.IsPassed && score.PercentageResult >= ConfirmationThreshold ? score.RequiredLevel : null),
                PassedTasksCount = (int?)scores.Sum(score => score.IsPassed ? 1 : 0),
                AverageScore = (decimal?)scores.Average(score => score.PercentageResult)
            };

        var items =
            from skill in database.Skills
            join category in database.Categories on skill.CategoryId equals category.CategoryId
            join declaration in database.StudentSkills.Where(item => item.StudentId == studentId)
                on skill.SkillId equals declaration.SkillId into declarations
            from declaration in declarations.DefaultIfEmpty()
            join evaluation in evaluations on skill.SkillId equals evaluation.SkillId into results
            from evaluation in results.DefaultIfEmpty()
            let declaredLevel = (int?)declaration.DeclaredLevel
            where declaredLevel != null || evaluation.ConfirmedLevel != null
            orderby skill.Name, category.Name, skill.SkillId
            select new
            {
                skill.SkillId, skill.Name, Category = category.Name, DeclaredLevel = declaredLevel,
                evaluation.ConfirmedLevel, evaluation.PassedTasksCount, evaluation.AverageScore
            };

        return Results.Ok(new { Items = await items.ToListAsync(cancellationToken) });
    }

    private static IResult ProfileNotFound() =>
        Results.NotFound(new ApiError("NOT_FOUND", "Nie znaleziono profilu studenta."));

    private static IResult InvalidItems(string message) =>
        Results.BadRequest(new ApiError("VALIDATION_ERROR", "Niepoprawne dane.",
            new Dictionary<string, string[]> { ["items"] = [message] }));
}

internal sealed record StudentSkillsRequest(StudentSkillRequest?[]? Items);

internal sealed record StudentSkillRequest(Guid? SkillId, int? DeclaredLevel);
