using Platforma.Api.Data;
using Platforma.Api.Applications;

namespace Platforma.Api.Offers;

internal sealed class Offer
{
    public const string Draft = "Draft";
    public const string Open = "Open";
    public const string Closed = "Closed";

    public Guid OfferId { get; init; }
    public Guid EmployerId { get; init; }
    public EmployerProfile Employer { get; set; } = null!;
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
    public string Position { get; set; } = "";
    public string City { get; set; } = "";
    public string WorkMode { get; set; } = "";
    public string WorkDimension { get; set; } = "";
    public string Status { get; set; } = Draft;
    public int? ApplicationLimit { get; set; }
    public Guid? CategoryId { get; set; }
    public Category? Category { get; set; }
    public Guid[] DraftSkillIds { get; set; } = [];
    public RecruitmentTask? Task { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
}

internal sealed class Category(Guid categoryId, string name, string description)
{
    public Guid CategoryId { get; private set; } = categoryId;
    public string Name { get; private set; } = name;
    public string Description { get; private set; } = description;
}

internal sealed class Skill(Guid skillId, string name, Guid categoryId, bool isSelectable = true)
{
    public Guid SkillId { get; private set; } = skillId;
    public string Name { get; private set; } = name;
    public Guid CategoryId { get; private set; } = categoryId;
    /// <summary>False: skill zostaje w historii, ale nie pojawia się przy nowych ofertach i zadaniach.</summary>
    public bool IsSelectable { get; private set; } = isSelectable;
}

internal sealed class RecruitmentTask
{
    public const long DefaultMaxFileSize = 10 * 1024 * 1024;
    public const int MaxFiles = 3;

    public Guid TaskId { get; init; }
    public Guid OfferId { get; init; }
    public Offer Offer { get; set; } = null!;
    public string Title { get; set; } = "";
    public string PreliminaryDescription { get; set; } = "";
    public string DetailedDescription { get; set; } = "";
    /// <summary>Klucz dla oceniającego. Kandydat go nie dostaje.</summary>
    public string? GraderNote { get; set; }
    public int PassThreshold { get; set; }
    public int TimeLimitMinutes { get; set; }
    public DateTime? Deadline { get; set; }
    public string[] ResponseFormat { get; set; } = [];
    public long MaxFileSizeBytes { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
    public List<TaskSkill> Skills { get; } = [];
    public List<Application> Applications { get; } = [];
    public List<RubricCriterion> Criteria { get; } = [];
    public List<TaskMaterial> Materials { get; } = [];
}

internal sealed class TaskSkill
{
    public Guid TaskId { get; init; }
    public Guid SkillId { get; init; }
    public Skill Skill { get; init; } = null!;
    public int? RequiredLevel { get; set; }
}

internal sealed class RubricCriterion
{
    public Guid CriterionId { get; init; }
    public Guid TaskId { get; init; }
    public string Name { get; init; } = "";
    public string Description { get; init; } = "";
    public int Weight { get; init; }
    public int SortOrder { get; init; }
    /// <summary>Null: kryterium liczy się tylko do wyniku ogólnego. Ustawione: dokładnie jeden skill zadania.</summary>
    public Guid? SkillId { get; set; }
    public List<CriterionLevel> Levels { get; init; } = [];
}

internal sealed class CriterionLevel
{
    public Guid CriterionLevelId { get; init; }
    public Guid CriterionId { get; init; }
    public int LevelNumber { get; init; }
    public string Description { get; init; } = "";
}
