using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;
using Platforma.Api.Offers;

namespace Platforma.Api.Applications;

internal static class ApplicationModelConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var application = model.Entity<Application>();
        application.ToTable("applications", table => table.HasCheckConstraint("CK_applications_Status", """
            "Status" IN ('NotStarted', 'InProgress', 'SubmittedForReview', 'ProcessFinished')
            """));
        application.HasKey(item => item.ApplicationId);
        application.HasOne(item => item.Student).WithMany().HasForeignKey(item => item.StudentId).OnDelete(DeleteBehavior.Restrict);
        application.HasOne(item => item.Task).WithMany(item => item.Applications).HasForeignKey(item => item.TaskId)
            .OnDelete(DeleteBehavior.Restrict);
        application.HasIndex(item => new { item.StudentId, item.TaskId }).IsUnique();
        application.HasIndex(item => new { item.StudentId, item.AppliedAt });
        application.HasIndex(item => new { item.TaskId, item.Status });

        var submission = model.Entity<Submission>();
        submission.ToTable("submissions");
        submission.HasKey(item => item.SubmissionId);
        application.HasOne(item => item.Submission).WithOne(item => item.Application)
            .HasForeignKey<Submission>(item => item.ApplicationId);
        submission.Property(item => item.Description).HasMaxLength(10000);
        submission.Property(item => item.Link).HasMaxLength(2000);

        var attachment = model.Entity<Attachment>();
        attachment.ToTable("attachments");
        attachment.HasKey(item => item.AttachmentId);
        submission.HasMany(item => item.Attachments).WithOne().HasForeignKey(item => item.SubmissionId);
        var content = model.Entity<AttachmentContent>();
        content.ToTable("attachment_contents");
        content.HasKey(item => item.AttachmentId);
        attachment.HasOne(item => item.Content).WithOne().HasForeignKey<AttachmentContent>(item => item.AttachmentId);

        var evaluation = model.Entity<Evaluation>();
        evaluation.ToTable("evaluations", table => table.HasCheckConstraint("CK_evaluations_PercentageResult", """
            "PercentageResult" BETWEEN 0 AND 100
            """));
        evaluation.HasKey(item => item.EvaluationId);
        submission.HasOne(item => item.Evaluation).WithOne().HasForeignKey<Evaluation>(item => item.SubmissionId);
        evaluation.HasOne<EmployerProfile>().WithMany().HasForeignKey(item => item.EvaluatorId).OnDelete(DeleteBehavior.Restrict);
        evaluation.Property(item => item.PercentageResult).HasPrecision(5, 2);
        evaluation.Property(item => item.Feedback).HasMaxLength(2000);

        var criterion = model.Entity<CriterionEvaluation>();
        criterion.ToTable("criterion_evaluations");
        criterion.HasKey(item => item.CriterionEvaluationId);
        evaluation.HasMany(item => item.Criteria).WithOne().HasForeignKey(item => item.EvaluationId);
        criterion.HasOne(item => item.Criterion).WithMany().HasForeignKey(item => item.CriterionId).OnDelete(DeleteBehavior.Restrict);
        criterion.HasOne(item => item.Level).WithMany()
            .HasForeignKey(item => new { item.CriterionId, item.CriterionLevelId })
            .HasPrincipalKey(item => new { item.CriterionId, item.CriterionLevelId }).OnDelete(DeleteBehavior.Restrict);
        criterion.HasIndex(item => new { item.EvaluationId, item.CriterionId }).IsUnique();
        criterion.Property(item => item.Comment).HasMaxLength(200);

        var evidence = model.Entity<StudentSkillEvidence>();
        evidence.ToTable("student_skill_evidence", table => table.HasCheckConstraint(
            "CK_student_skill_evidence_Score", """ "Score" BETWEEN 0 AND 100 """));
        evidence.HasKey(item => new { item.ApplicationId, item.SkillId });
        evidence.Property(item => item.Score).HasPrecision(5, 2);
        evidence.HasOne<Application>().WithMany().HasForeignKey(item => item.ApplicationId).OnDelete(DeleteBehavior.Restrict);
        evidence.HasOne<StudentProfile>().WithMany().HasForeignKey(item => item.StudentId).OnDelete(DeleteBehavior.Restrict);
        evidence.HasOne<RecruitmentTask>().WithMany().HasForeignKey(item => item.TaskId).OnDelete(DeleteBehavior.Restrict);
        evidence.HasOne<Skill>().WithMany().HasForeignKey(item => item.SkillId).OnDelete(DeleteBehavior.Restrict);
        evidence.HasIndex(item => new { item.StudentId, item.SkillId });
    }
}
