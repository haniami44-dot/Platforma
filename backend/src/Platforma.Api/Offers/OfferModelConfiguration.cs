using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Offers;

internal static class OfferModelConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var offer = model.Entity<Offer>();
        offer.ToTable("offers", table =>
        {
            table.HasCheckConstraint("CK_offers_ApplicationLimit", """
                "ApplicationLimit" > 0
                """);
            table.HasCheckConstraint("CK_offers_Status", """
                "Status" IN ('Draft', 'Open', 'Closed')
                """);
        });
        offer.HasKey(item => item.OfferId);
        offer.HasOne(item => item.Employer).WithMany().HasForeignKey(item => item.EmployerId);
        offer.HasOne(item => item.Category).WithMany().HasForeignKey(item => item.CategoryId);
        offer.HasIndex(item => new { item.Status, item.CreatedAt });
        offer.HasIndex(item => new { item.EmployerId, item.CreatedAt });

        var task = model.Entity<RecruitmentTask>();
        task.ToTable("tasks", table =>
        {
            table.HasCheckConstraint("CK_tasks_PassThreshold", """
                "PassThreshold" BETWEEN 0 AND 100
                """);
            table.HasCheckConstraint("CK_tasks_TimeLimitMinutes", """
                "TimeLimitMinutes" > 0
                """);
            table.HasCheckConstraint("CK_tasks_MaxFileSizeBytes", """
                "MaxFileSizeBytes" BETWEEN 1 AND 10485760
                """);
        });
        task.HasKey(item => item.TaskId);
        task.HasOne(item => item.Offer).WithOne(item => item.Task)
            .HasForeignKey<RecruitmentTask>(item => item.OfferId);
        task.Property(item => item.ResponseFormat).HasColumnType("jsonb");

        var category = model.Entity<Category>();
        category.ToTable("categories");
        category.HasKey(item => item.CategoryId);
        category.HasIndex(item => item.Name).IsUnique();

        var skill = model.Entity<Skill>();
        skill.ToTable("skills");
        skill.HasKey(item => item.SkillId);
        skill.HasOne<Category>().WithMany().HasForeignKey(item => item.CategoryId);
        skill.HasIndex(item => new { item.CategoryId, item.Name }).IsUnique();

        var taskSkill = model.Entity<TaskSkill>();
        taskSkill.ToTable("task_skills", table => table.HasCheckConstraint("CK_task_skills_RequiredLevel", """
            "RequiredLevel" BETWEEN 0 AND 3
            """));
        taskSkill.HasKey(item => new { item.TaskId, item.SkillId });
        taskSkill.HasOne<RecruitmentTask>().WithMany(item => item.Skills).HasForeignKey(item => item.TaskId);
        taskSkill.HasOne(item => item.Skill).WithMany().HasForeignKey(item => item.SkillId);

        var criterion = model.Entity<RubricCriterion>();
        criterion.ToTable("rubric_criteria", table => table.HasCheckConstraint("CK_rubric_criteria_Weight", """
            "Weight" BETWEEN 1 AND 100
            """));
        criterion.HasKey(item => item.CriterionId);
        criterion.HasOne<RecruitmentTask>().WithMany(item => item.Criteria).HasForeignKey(item => item.TaskId);

        var level = model.Entity<CriterionLevel>();
        level.ToTable("criterion_levels", table => table.HasCheckConstraint("CK_criterion_levels_LevelNumber", """
            "LevelNumber" BETWEEN 0 AND 3
            """));
        level.HasKey(item => item.CriterionLevelId);
        level.HasOne<RubricCriterion>().WithMany(item => item.Levels).HasForeignKey(item => item.CriterionId);
        level.HasIndex(item => new { item.CriterionId, item.LevelNumber }).IsUnique();

        // Match the dictionary IDs already used by the Angular mock data.
        var it = SeedId("c", 1);
        var marketing = SeedId("c", 2);
        var sales = SeedId("c", 3);
        category.HasData(
            new Category(it, "IT", "Technologie informacyjne"),
            new Category(marketing, "Marketing", "Marketing i komunikacja"),
            new Category(sales, "Sprzedaż", "Sprzedaż i obsługa klienta"),
            new Category(SeedId("c", 4), "Zdrowie i uroda", "Zdrowie, uroda i wellness"));
        skill.HasData(
            new Skill(SeedId("5", 1), "Python", it),
            new Skill(SeedId("5", 2), "C#", it),
            new Skill(SeedId("5", 3), ".NET", it),
            new Skill(SeedId("5", 4), "Java", it),
            new Skill(SeedId("5", 5), "Docker", it),
            new Skill(SeedId("5", 6), "SQL", it),
            new Skill(SeedId("5", 7), "Excel", it),
            new Skill(SeedId("5", 8), "Power BI", it),
            new Skill(SeedId("5", 9), "SEO", marketing),
            new Skill(SeedId("5", 10), "Analiza", marketing),
            new Skill(SeedId("5", 11), "CRM", sales));
    }

    private static Guid SeedId(string prefix, int number) => Guid.Parse($"{prefix}0000000-0000-4000-8000-{number:D12}");
}
