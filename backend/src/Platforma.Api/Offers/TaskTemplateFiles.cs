using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Offers;

/// <summary>
/// Bajty plików nie wchodzą do migracji. Przy odczycie szablonów dopisujemy je, jeśli jeszcze ich nie ma.
/// </summary>
internal static class TaskTemplateFiles
{
    public static readonly IReadOnlyList<TaskTemplateFile> Built =
    [
        File(5, "kawiarnie.xlsx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", TemplateDataFiles.CafeWorkbook()),
        File(6, "ankieta.csv", "text/csv", System.Text.Encoding.UTF8.GetBytes(TemplateDataFiles.SurveyCsv()))
    ];

    public static async Task Ensure(PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var present = await database.TaskTemplateFiles.AsNoTracking()
            .Select(file => new { file.TemplateId, file.FileName })
            .ToListAsync(cancellationToken);
        var missing = Built.Where(file => !present.Any(item =>
            item.TemplateId == file.TemplateId && item.FileName == file.FileName)).ToArray();
        if (missing.Length == 0)
        {
            return;
        }

        database.TaskTemplateFiles.AddRange(missing.Select(file => new TaskTemplateFile
        {
            FileId = file.FileId,
            TemplateId = file.TemplateId,
            FileName = file.FileName,
            ContentType = file.ContentType,
            Bytes = file.Bytes
        }));
        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            database.ChangeTracker.Clear();
        }
    }

    private static TaskTemplateFile File(int templateNumber, string name, string contentType, byte[] bytes) => new()
    {
        FileId = Guid.Parse($"71000000-0000-4000-8000-{templateNumber:D12}"),
        TemplateId = TaskTemplateCatalog.Id(templateNumber),
        FileName = name,
        ContentType = contentType,
        Bytes = bytes
    };
}
