using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Data;
using Platforma.Api.Users;

namespace Platforma.Api.Offers;

internal static class TaskMaterialEndpoints
{
    public static void Map(WebApplication app)
    {
        var materials = app.MapGroup("/api/tasks/{taskId:guid}/materials").RequireAuthorization();
        materials.MapGet("", List);
        materials.MapPost("", Upload).Accepts<IFormCollection>("multipart/form-data");
        materials.MapGet("/{materialId:guid}", Download);
        materials.MapDelete("/{materialId:guid}", Delete);
        app.MapGet("/api/applications/{applicationId:guid}/materials/{materialId:guid}", DownloadForCandidate)
            .RequireAuthorization();
    }

    private static async Task<IResult> List(
        Guid taskId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        if (await OwnedTask(taskId, principal, database, cancellationToken) is null)
        {
            return OfferErrors.NotFound();
        }

        var files = await database.TaskMaterials.AsNoTracking()
            .Where(item => item.TaskId == taskId)
            .OrderBy(item => item.UploadedAt).ThenBy(item => item.MaterialId)
            .Select(item => new { item.MaterialId, item.FileName, item.ContentType, item.FileSizeBytes })
            .ToListAsync(cancellationToken);
        return Results.Ok(files);
    }

    private static async Task<IResult> Upload(
        Guid taskId, HttpRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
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
            return OfferErrors.InvalidState("Zadanie ma już aplikacje i nie można zmieniać materiałów.");
        }

        var count = await database.TaskMaterials.CountAsync(item => item.TaskId == taskId, cancellationToken);
        if (count >= TaskMaterial.MaxFiles)
        {
            return OfferErrors.Validation(new() { ["file"] = ["Można dodać najwyżej 3 materiały."] });
        }

        if (!request.HasFormContentType)
        {
            return OfferErrors.Validation(new() { ["file"] = ["Wyślij materiał jako plik."] });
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
            return OfferErrors.Validation(new() { ["file"] = ["Nie udało się odczytać pliku."] });
        }

        var file = form.Files.GetFile("file") ?? (form.Files.Count == 1 ? form.Files[0] : null);
        if (file is null || file.Length == 0)
        {
            return OfferErrors.Validation(new() { ["file"] = ["Wybierz plik."] });
        }

        if (file.Length > TaskMaterial.MaxBytes)
        {
            return TooLarge();
        }

        await using var input = file.OpenReadStream();
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await input.ReadAsync(chunk, cancellationToken)) > 0)
        {
            if (buffer.Length + read > TaskMaterial.MaxBytes)
            {
                return TooLarge();
            }

            buffer.Write(chunk, 0, read);
        }

        var bytes = buffer.ToArray();
        var name = MaterialFiles.SafeName(file.FileName);
        var contentType = MaterialFiles.ContentType(name, bytes);
        if (contentType is null)
        {
            return Results.Json(
                new ApiError("UNSUPPORTED_FILE_TYPE", "Materiał musi być plikiem CSV, XLSX, PDF, PNG albo JPG."),
                statusCode: StatusCodes.Status400BadRequest);
        }

        var materialId = Guid.NewGuid();
        database.TaskMaterials.Add(new TaskMaterial
        {
            MaterialId = materialId,
            TaskId = taskId,
            FileName = name,
            ContentType = contentType,
            FileSizeBytes = bytes.LongLength,
            UploadedAt = DateTime.UtcNow,
            Content = new TaskMaterialContent { MaterialId = materialId, Bytes = bytes }
        });
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Created($"/api/tasks/{taskId}/materials/{materialId}", new
        {
            materialId,
            fileName = name,
            contentType,
            fileSizeBytes = bytes.LongLength
        });
    }

    private static async Task<IResult> Delete(
        Guid taskId, Guid materialId, ClaimsPrincipal principal, PlatformaDbContext database,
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
            return OfferErrors.InvalidState("Zadanie ma już aplikacje i nie można zmieniać materiałów.");
        }

        var material = await database.TaskMaterials
            .SingleOrDefaultAsync(item => item.MaterialId == materialId && item.TaskId == taskId, cancellationToken);
        if (material is null)
        {
            return OfferErrors.NotFound();
        }

        var content = await database.Set<TaskMaterialContent>()
            .SingleOrDefaultAsync(item => item.MaterialId == materialId, cancellationToken);
        if (content is not null)
        {
            database.Remove(content);
        }

        database.Remove(material);
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.NoContent();
    }

    private static async Task<IResult> Download(
        Guid taskId, Guid materialId, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        if (await OwnedTask(taskId, principal, database, cancellationToken) is null)
        {
            return OfferErrors.NotFound();
        }

        return await File(materialId, taskId, database, cancellationToken);
    }

    private static async Task<IResult> DownloadForCandidate(
        Guid applicationId, Guid materialId, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var accountId = UserEndpoints.UserId(principal);
        if (accountId is null)
        {
            return OfferErrors.NotFound();
        }

        var application = await database.Applications.AsNoTracking().VisibleTo(accountId.Value)
            .SingleOrDefaultAsync(item => item.ApplicationId == applicationId, cancellationToken);
        if (application is null || application.StartedAt is null)
        {
            return OfferErrors.NotFound();
        }

        return await File(materialId, application.TaskId, database, cancellationToken);
    }

    private static async Task<RecruitmentTask?> OwnedTask(
        Guid taskId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        return employerId is null
            ? null
            : await database.Tasks.AsNoTracking().Include(task => task.Offer)
                .SingleOrDefaultAsync(task => task.TaskId == taskId && task.Offer.EmployerId == employerId, cancellationToken);
    }

    private static async Task<IResult> File(
        Guid materialId, Guid taskId, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var material = await database.TaskMaterials.AsNoTracking()
            .SingleOrDefaultAsync(item => item.MaterialId == materialId && item.TaskId == taskId, cancellationToken);
        if (material is null)
        {
            return OfferErrors.NotFound();
        }

        var content = await database.Set<TaskMaterialContent>().AsNoTracking()
            .SingleOrDefaultAsync(item => item.MaterialId == materialId, cancellationToken);
        return content is null
            ? OfferErrors.NotFound()
            : Results.File(content.Bytes, material.ContentType, material.FileName);
    }

    private static IResult TooLarge() => Results.Json(
        new ApiError("FILE_TOO_LARGE", "Materiał może mieć najwyżej 10 MB."),
        statusCode: StatusCodes.Status400BadRequest);
}
