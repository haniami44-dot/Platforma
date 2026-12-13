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
    internal DbSet<Offer> Offers => Set<Offer>();
    internal DbSet<RecruitmentTask> Tasks => Set<RecruitmentTask>();
    internal DbSet<Category> Categories => Set<Category>();
    internal DbSet<Skill> Skills => Set<Skill>();
    internal DbSet<Application> Applications => Set<Application>();
    internal DbSet<Submission> Submissions => Set<Submission>();
    internal DbSet<Attachment> Attachments => Set<Attachment>();
    internal DbSet<Evaluation> Evaluations => Set<Evaluation>();

    internal DbSet<ExternalLogin> ExternalLogins => Set<ExternalLogin>();
    internal DbSet<LoginSession> LoginSessions => Set<LoginSession>();
    internal DbSet<EmailLoginLink> EmailLoginLinks => Set<EmailLoginLink>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var user = modelBuilder.Entity<UserAccount>();
        user.ToTable("users");
        user.HasKey(account => account.UserId);
        user.HasIndex(account => account.Email).IsUnique();

        var student = modelBuilder.Entity<StudentProfile>();
        student.ToTable("students");
        student.HasKey(profile => profile.UserId);
        user.HasOne(account => account.Student).WithOne(profile => profile.Account)
            .HasForeignKey<StudentProfile>(profile => profile.UserId);

        var employer = modelBuilder.Entity<EmployerProfile>();
        employer.ToTable("employers");
        employer.HasKey(profile => profile.UserId);
        user.HasOne(account => account.Employer).WithOne()
            .HasForeignKey<EmployerProfile>(profile => profile.UserId);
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
    public StudentProfile? Student { get; set; }
    public EmployerProfile? Employer { get; set; }
}
