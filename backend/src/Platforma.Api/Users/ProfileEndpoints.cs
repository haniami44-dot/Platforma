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
        return account?.Employer is { } profile ? EmployerResponse(account, profile) : NotFound();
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
        IWebHostEnvironment environment,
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
                IsApproved = environment.IsDevelopment(),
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
        return EmployerResponse(account, employer);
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

    private static IResult EmployerResponse(UserAccount account, EmployerProfile profile) =>
        Results.Ok(new
        {
            account.UserId, account.Email, profile.CompanyName, profile.CompanyDescription, profile.Industry,
            profile.RecruiterFirstName, profile.RecruiterLastName, profile.IsApproved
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
