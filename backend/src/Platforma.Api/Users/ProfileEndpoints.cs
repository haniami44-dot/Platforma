using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Users;

internal static class ProfileEndpoints
{
    public static void Map(WebApplication app)
    {
        var student = app.MapGroup("/api/students/me").RequireAuthorization();
        student.MapGet("", GetStudent);
        student.MapPut("", PutStudent);
        StudentSkillEndpoints.Map(student);

        var employer = app.MapGroup("/api/employers/me").RequireAuthorization();
        employer.MapGet("", GetEmployer);
        employer.MapPut("", PutEmployer);
        employer.MapGet("/logo", GetLogo);
        // Jak zgłoszenie plików: odczyt formularza ręcznie. Parametr IFormFile włącza
        // drugą kontrolę antiforgery, która szuka tokenu w treści formularza i odrzuca zapis.
        employer.MapPut("/logo", PutLogo).Accepts<IFormCollection>("multipart/form-data");
        employer.MapDelete("/logo", DeleteLogo);
    }

    private static async Task<IResult> GetStudent(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var account = await UserEndpoints.FindAccount(database, UserEndpoints.UserId(principal)!.Value,
            cancellationToken);
        return account?.Student is { } profile ? StudentResponse(account, profile) : NotFound();
    }

    private static async Task<IResult> GetEmployer(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var account = await UserEndpoints.FindAccount(database, UserEndpoints.UserId(principal)!.Value,
            cancellationToken);
        if (account?.Employer is not { } profile)
        {
            return NotFound();
        }

        var hasLogo = await database.EmployerLogos.AnyAsync(item => item.EmployerId == profile.UserId, cancellationToken);
        return EmployerResponse(account, profile, hasLogo);
    }

    private static async Task<IResult> PutStudent(
        StudentProfileRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var account = await LockAccount(principal, database, cancellationToken);
        if (account is null)
        {
            return NotFound();
        }

        if (await database.Employers.AnyAsync(profile => profile.UserId == account.UserId, cancellationToken))
        {
            return ProfileConflict();
        }

        var student = await database.Students.FindAsync([account.UserId], cancellationToken);
        var errors = new Dictionary<string, string[]>();
        Require(errors, "firstName", request.FirstName);
        Require(errors, "lastName", request.LastName);
        if (request.TermsAccepted == false || (student?.TermsAcceptedAt is null && request.TermsAccepted != true))
        {
            errors["termsAccepted"] = ["Wymagana jest akceptacja warunków."];
        }

        if (errors.Count > 0)
        {
            return ValidationError(errors);
        }

        var now = DateTime.UtcNow;
        if (student is null)
        {
            student = new StudentProfile { UserId = account.UserId, CreatedAt = now };
            database.Students.Add(student);
        }

        student.TermsAcceptedAt ??= now;
        student.University = Optional(request.University);
        student.FieldOfStudy = Optional(request.FieldOfStudy);
        student.UpdatedAt = now;
        account.FirstName = request.FirstName!.Trim();
        account.LastName = request.LastName!.Trim();
        account.UpdatedAt = now;

        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return StudentResponse(account, student);
    }

    private static async Task<IResult> PutEmployer(
        EmployerProfileRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var account = await LockAccount(principal, database, cancellationToken);
        if (account is null)
        {
            return NotFound();
        }

        if (await database.Students.AnyAsync(profile => profile.UserId == account.UserId, cancellationToken))
        {
            return ProfileConflict();
        }

        var errors = new Dictionary<string, string[]>();
        Require(errors, "companyName", request.CompanyName);
        Require(errors, "recruiterFirstName", request.RecruiterFirstName);
        Require(errors, "recruiterLastName", request.RecruiterLastName);
        if (errors.Count > 0)
        {
            return ValidationError(errors);
        }

        var now = DateTime.UtcNow;
        var employer = await database.Employers.FindAsync([account.UserId], cancellationToken);
        if (employer is null)
        {
            employer = new EmployerProfile
            {
                IsApproved = true,
                UserId = account.UserId,
                CreatedAt = now,
                CompanyName = request.CompanyName!.Trim(),
                RecruiterFirstName = request.RecruiterFirstName!.Trim(),
                RecruiterLastName = request.RecruiterLastName!.Trim()
            };
            database.Employers.Add(employer);
        }
        else
        {
            employer.CompanyName = request.CompanyName!.Trim();
            employer.RecruiterFirstName = request.RecruiterFirstName!.Trim();
            employer.RecruiterLastName = request.RecruiterLastName!.Trim();
        }

        employer.CompanyDescription = Optional(request.CompanyDescription);
        employer.Industry = Optional(request.Industry);
        employer.UpdatedAt = now;
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        var hasLogo = await database.EmployerLogos.AnyAsync(item => item.EmployerId == employer.UserId, cancellationToken);
        return EmployerResponse(account, employer, hasLogo);
    }

    private static async Task<IResult> GetLogo(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = UserEndpoints.UserId(principal);
        var logo = employerId is null ? null : await database.EmployerLogos
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.EmployerId == employerId, cancellationToken);
        if (logo is null)
        {
            return NotFound();
        }

        return Results.File(logo.Bytes, logo.ContentType);
    }

    private static async Task<IResult> PutLogo(
        HttpRequest request, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await EmployerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return NotFound();
        }

        if (!request.HasFormContentType)
        {
            return ValidationError(new Dictionary<string, string[]> { ["file"] = ["Wyślij logo jako plik."] });
        }

        IFormCollection form;
        try
        {
            form = await request.ReadFormAsync(cancellationToken);
        }
        catch (BadHttpRequestException exception) when (exception.StatusCode == StatusCodes.Status413PayloadTooLarge)
        {
            return Results.Json(
                new ApiError("FILE_TOO_LARGE", "Logo może mieć najwyżej 1 MB."),
                statusCode: StatusCodes.Status400BadRequest);
        }
        catch (InvalidDataException)
        {
            return ValidationError(new Dictionary<string, string[]> { ["file"] = ["Nie udało się odczytać pliku logo."] });
        }

        var file = form.Files.GetFile("file") ?? (form.Files.Count == 1 ? form.Files[0] : null);
        if (file is null || file.Length == 0)
        {
            return ValidationError(new Dictionary<string, string[]> { ["file"] = ["Wybierz plik logo."] });
        }

        if (file.Length > CompanyLogo.MaxBytes)
        {
            return Results.Json(
                new ApiError("FILE_TOO_LARGE", "Logo może mieć najwyżej 1 MB."),
                statusCode: StatusCodes.Status400BadRequest);
        }

        await using var input = file.OpenReadStream();
        using var buffer = new MemoryStream();
        var chunk = new byte[81920];
        int read;
        while ((read = await input.ReadAsync(chunk, cancellationToken)) > 0)
        {
            if (buffer.Length + read > CompanyLogo.MaxBytes)
            {
                return Results.Json(
                    new ApiError("FILE_TOO_LARGE", "Logo może mieć najwyżej 1 MB."),
                    statusCode: StatusCodes.Status400BadRequest);
            }

            buffer.Write(chunk, 0, read);
        }

        var bytes = buffer.ToArray();
        var contentType = CompanyLogo.Detect(bytes);
        if (contentType is null)
        {
            return Results.Json(
                new ApiError("UNSUPPORTED_FILE_TYPE", "Logo musi być plikiem PNG, JPG albo WebP."),
                statusCode: StatusCodes.Status400BadRequest);
        }

        var existing = await database.EmployerLogos.SingleOrDefaultAsync(
            item => item.EmployerId == employerId, cancellationToken);
        if (existing is null)
        {
            database.EmployerLogos.Add(new EmployerLogo
            {
                EmployerId = employerId.Value,
                ContentType = contentType,
                Bytes = bytes,
                UpdatedAt = DateTime.UtcNow
            });
        }
        else
        {
            existing.ContentType = contentType;
            existing.Bytes = bytes;
            existing.UpdatedAt = DateTime.UtcNow;
        }

        await database.SaveChangesAsync(cancellationToken);
        return Results.NoContent();
    }

    private static async Task<IResult> DeleteLogo(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await EmployerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return NotFound();
        }

        var logo = await database.EmployerLogos.SingleOrDefaultAsync(
            item => item.EmployerId == employerId, cancellationToken);
        if (logo is null)
        {
            return NotFound();
        }

        database.EmployerLogos.Remove(logo);
        await database.SaveChangesAsync(cancellationToken);
        return Results.NoContent();
    }

    private static async Task<Guid?> EmployerId(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var userId = UserEndpoints.UserId(principal);
        return userId is null ? null : await database.Employers
            .Where(profile => profile.UserId == userId)
            .Select(profile => (Guid?)profile.UserId)
            .SingleOrDefaultAsync(cancellationToken);
    }

    // Serialize the two profile creation paths for the same account.
    private static Task<UserAccount?> LockAccount(
        ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Users
            .FromSql($"""
                SELECT * FROM users WHERE "UserId" = {UserEndpoints.UserId(principal)!.Value} FOR UPDATE
                """)
            .SingleOrDefaultAsync(cancellationToken);

    private static IResult StudentResponse(UserAccount account, StudentProfile profile) =>
        Results.Ok(new
        {
            account.UserId, account.Email, account.FirstName, account.LastName,
            profile.University, profile.FieldOfStudy, profile.TermsAcceptedAt
        });

    private static IResult EmployerResponse(UserAccount account, EmployerProfile profile, bool hasLogo) =>
        Results.Ok(new
        {
            account.UserId, account.Email, profile.CompanyName, profile.CompanyDescription, profile.Industry,
            profile.RecruiterFirstName, profile.RecruiterLastName, profile.IsApproved, hasLogo
        });

    private static IResult NotFound() =>
        Results.NotFound(new ApiError("NOT_FOUND", "Nie znaleziono konta lub profilu."));

    private static IResult ProfileConflict() =>
        Results.Conflict(new ApiError("PROFILE_TYPE_CONFLICT", "Użytkownik ma już profil innego typu."));

    private static IResult ValidationError(Dictionary<string, string[]> errors) =>
        Results.BadRequest(new ApiError("VALIDATION_ERROR", "Niepoprawne dane.", errors));

    private static void Require(Dictionary<string, string[]> errors, string field, string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            errors[field] = ["To pole jest wymagane."];
        }
    }

    private static string? Optional(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

internal sealed record StudentProfileRequest(
    string? FirstName, string? LastName, string? University, string? FieldOfStudy, bool? TermsAccepted);

internal sealed record EmployerProfileRequest(
    string? CompanyName, string? CompanyDescription, string? Industry,
    string? RecruiterFirstName, string? RecruiterLastName);
