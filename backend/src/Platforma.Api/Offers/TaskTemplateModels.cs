namespace Platforma.Api.Offers;

internal sealed class TaskTemplate
{
    public Guid TemplateId { get; init; }
    public string CategoryName { get; init; } = "";
    public int SortOrder { get; init; }
    public string Title { get; init; } = "";
    public string Context { get; init; } = "";
    public string Instructions { get; init; } = "";
    public string? GraderNote { get; init; }
    public int TimeLimitMinutes { get; init; }
    public int PassThreshold { get; init; } = 60;
    public string[] ResponseFormat { get; init; } = [];
    public bool ChoosesLanguage { get; init; }
    public string CriteriaJson { get; init; } = "[]";
    public string SkillIdsJson { get; init; } = "[]";
}

internal sealed class TaskTemplateFile
{
    public Guid FileId { get; init; }
    public Guid TemplateId { get; init; }
    public string FileName { get; init; } = "";
    public string ContentType { get; init; } = "";
    public byte[] Bytes { get; init; } = [];
}

/// <summary>Plik przygotowany przez pracodawcę. Kandydat dostaje go dopiero po rozpoczęciu zadania.</summary>
internal sealed class TaskMaterial
{
    public const int MaxFiles = 3;
    public const long MaxBytes = 10 * 1024 * 1024;

    public Guid MaterialId { get; init; }
    public Guid TaskId { get; init; }
    public string FileName { get; init; } = "";
    public string ContentType { get; init; } = "";
    public long FileSizeBytes { get; init; }
    public DateTime UploadedAt { get; init; }
    public TaskMaterialContent Content { get; init; } = null!;
}

internal sealed class TaskMaterialContent
{
    public Guid MaterialId { get; init; }
    public byte[] Bytes { get; init; } = [];
}
