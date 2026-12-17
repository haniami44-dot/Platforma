namespace Platforma.Api.Data;

public sealed class StudentProfile
{
    public UserAccount Account { get; init; } = null!;
    public Guid UserId { get; init; }
    public string? University { get; set; }
    public string? FieldOfStudy { get; set; }
    public DateTime? TermsAcceptedAt { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
}

public sealed class EmployerProfile
{
    public Guid UserId { get; init; }
    public required string CompanyName { get; set; }
    public string? CompanyDescription { get; set; }
    public string? Industry { get; set; }
    public required string RecruiterFirstName { get; set; }
    public required string RecruiterLastName { get; set; }
    public bool IsApproved { get; set; }
    /// <summary>Konto demonstracyjne. Jego oferty nie wchodzą do publicznego katalogu.</summary>
    public bool IsDemo { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
}

/// <summary>Logo firmy trzymane osobno, żeby odczyt profilu nie pobierał pliku.</summary>
internal sealed class EmployerLogo
{
    public Guid EmployerId { get; init; }
    public required string ContentType { get; set; }
    public required byte[] Bytes { get; set; }
    public DateTime UpdatedAt { get; set; }
}

internal sealed class StudentSkill
{
    public Guid StudentId { get; init; }
    public Guid SkillId { get; init; }
    public int DeclaredLevel { get; set; }
}
