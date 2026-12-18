using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Auth;
using Platforma.Api.Offers;

namespace Platforma.Api.Data;

public sealed class PlatformaDbContext(DbContextOptions<PlatformaDbContext> options) : DbContext(options)
{
    public DbSet<UserAccount> Users => Set<UserAccount>();

    public DbSet<StudentProfile> Students => Set<StudentProfile>();
    public DbSet<EmployerProfile> Employers => Set<EmployerProfile>();
    internal DbSet<EmployerLogo> EmployerLogos => Set<EmployerLogo>();
    internal DbSet<Offer> Offers => Set<Offer>();
    internal DbSet<RecruitmentTask> Tasks => Set<RecruitmentTask>();
    internal DbSet<Category> Categories => Set<Category>();
    internal DbSet<Skill> Skills => Set<Skill>();
    internal DbSet<TaskTemplate> TaskTemplates => Set<TaskTemplate>();
    internal DbSet<TaskTemplateFile> TaskTemplateFiles => Set<TaskTemplateFile>();
    internal DbSet<TaskMaterial> TaskMaterials => Set<TaskMaterial>();
    internal DbSet<StudentSkill> StudentSkills => Set<StudentSkill>();
    internal DbSet<Application> Applications => Set<Application>();
    internal DbSet<Submission> Submissions => Set<Submission>();
    internal DbSet<Attachment> Attachments => Set<Attachment>();
    internal DbSet<Evaluation> Evaluations => Set<Evaluation>();
    internal DbSet<StudentSkillEvidence> SkillEvidence => Set<StudentSkillEvidence>();

    internal DbSet<ExternalLogin> ExternalLogins => Set<ExternalLogin>();
    internal DbSet<LoginSession> LoginSessions => Set<LoginSession>();
    internal DbSet<EmailLoginLink> EmailLoginLinks => Set<EmailLoginLink>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var user = modelBuilder.Entity<UserAccount>();
        user.ToTable("users");
        user.HasKey(account => account.UserId);
        user.HasIndex(account => account.Email).IsUnique();
        user.HasIndex(account => account.DemoWorkspaceId);

        var student = modelBuilder.Entity<StudentProfile>();
        student.ToTable("students");
        student.HasKey(profile => profile.UserId);
        user.HasOne(account => account.Student).WithOne(profile => profile.Account)
            .HasForeignKey<StudentProfile>(profile => profile.UserId);

        var studentSkill = modelBuilder.Entity<StudentSkill>();
        studentSkill.ToTable("student_skills", table => table.HasCheckConstraint(
            "CK_student_skills_DeclaredLevel", """ "DeclaredLevel" BETWEEN 0 AND 3 """));
        studentSkill.HasKey(item => new { item.StudentId, item.SkillId });
        studentSkill.HasOne<StudentProfile>().WithMany().HasForeignKey(item => item.StudentId);
        studentSkill.HasOne<Skill>().WithMany().HasForeignKey(item => item.SkillId);

        var employer = modelBuilder.Entity<EmployerProfile>();
        employer.ToTable("employers");
        employer.HasKey(profile => profile.UserId);
        employer.Property(profile => profile.IsDemo).HasDefaultValue(false);
        user.HasOne(account => account.Employer).WithOne()
            .HasForeignKey<EmployerProfile>(profile => profile.UserId);

        var logo = modelBuilder.Entity<EmployerLogo>();
        logo.ToTable("employer_logos");
        logo.HasKey(item => item.EmployerId);
        logo.Property(item => item.Bytes).HasColumnType("bytea");
        logo.HasOne<EmployerProfile>().WithOne().HasForeignKey<EmployerLogo>(item => item.EmployerId)
            .OnDelete(DeleteBehavior.Cascade);
        OfferModelConfiguration.Configure(modelBuilder);
        ApplicationModelConfiguration.Configure(modelBuilder);
        AuthModelConfiguration.Configure(modelBuilder);
    }
}

public sealed class UserAccount
{
    public Guid UserId { get; init; }
    public required string Email { get; set; }
    public DateTime? EmailVerifiedAt { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }
    public DateTime CreatedAt { get; init; }
    public DateTime UpdatedAt { get; set; }
    /// <summary>Wspólny identyfikator jednej kopii demo. Null oznacza zwykłe konto.</summary>
    public Guid? DemoWorkspaceId { get; set; }
    public StudentProfile? Student { get; set; }
    public EmployerProfile? Employer { get; set; }
}
