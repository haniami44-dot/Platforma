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
        criterion.HasOne<Skill>().WithMany().HasForeignKey(item => item.SkillId).IsRequired(false)
            .OnDelete(DeleteBehavior.SetNull);

        var level = model.Entity<CriterionLevel>();
        level.ToTable("criterion_levels", table => table.HasCheckConstraint("CK_criterion_levels_LevelNumber", """
            "LevelNumber" BETWEEN 0 AND 3
            """));
        level.HasKey(item => item.CriterionLevelId);
        level.HasOne<RubricCriterion>().WithMany(item => item.Levels).HasForeignKey(item => item.CriterionId);
        level.HasIndex(item => new { item.CriterionId, item.LevelNumber }).IsUnique();

        // Identyfikatory słownika są stałe i zgodne z mockiem. Istniejących wpisów nie zmieniamy.
        var it = SeedId("c", 1);
        var marketing = SeedId("c", 2);
        var sales = SeedId("c", 3);
        var data = SeedId("c", 5);
        var ux = SeedId("c", 6);
        var finance = SeedId("c", 7);
        var languages = SeedId("c", 8);
        var projects = SeedId("c", 9);
        var general = SeedId("c", 10);
        category.HasData(
            new Category(it, "IT", "Technologie informacyjne"),
            new Category(marketing, "Marketing", "Marketing i komunikacja"),
            new Category(sales, "Sprzedaż", "Sprzedaż i obsługa klienta"),
            new Category(data, "Analiza danych", "Analiza danych, statystyka i uczenie maszynowe"),
            new Category(ux, "UX / UI", "Projektowanie interfejsów i doświadczeń użytkownika"),
            new Category(finance, "Finanse, księgowość, bankowość", "Finanse, księgowość i bankowość"),
            new Category(languages, "Języki obce", "Języki obce"),
            new Category(projects, "Zarządzanie projektami", "Zarządzanie projektami i praca zespołowa"),
            new Category(general, "Skille ogólne", "Umiejętności przydatne niezależnie od dziedziny"));
        skill.HasData(
            new Skill(SeedId("5", 1), "Python", it),
            new Skill(SeedId("5", 2), "C#", it),
            new Skill(SeedId("5", 3), ".NET", it),
            new Skill(SeedId("5", 4), "Java", it),
            new Skill(SeedId("5", 5), "Docker", it),
            new Skill(SeedId("5", 6), "SQL", it),
            new Skill(SeedId("5", 7), "Excel", data),
            new Skill(SeedId("5", 8), "Power BI", it),
            new Skill(SeedId("5", 9), "SEO", marketing),
            new Skill(SeedId("5", 10), "Analiza", marketing),
            new Skill(SeedId("5", 11), "CRM", sales),
            new Skill(SeedId("5", 12), "C / C++", it),
            new Skill(SeedId("5", 13), "JavaScript / TypeScript", it),
            new Skill(SeedId("5", 14), "Spring Boot", it),
            new Skill(SeedId("5", 15), "Angular", it),
            new Skill(SeedId("5", 16), "React", it),
            new Skill(SeedId("5", 17), "PostgreSQL", it),
            new Skill(SeedId("5", 18), "Testowanie oprogramowania", it),
            new Skill(SeedId("5", 19), "Git", it),
            new Skill(SeedId("5", 20), "GitHub / GitLab", it),
            new Skill(SeedId("5", 21), "CI/CD", it),
            new Skill(SeedId("5", 22), "AWS / Azure", it),
            new Skill(SeedId("5", 23), "Kubernetes", it),
            new Skill(SeedId("5", 24), "Security", it),
            new Skill(SeedId("5", 25), "Tableau", data),
            new Skill(SeedId("5", 26), "NumPy", data),
            new Skill(SeedId("5", 27), "Pandas", data),
            new Skill(SeedId("5", 28), "Matplotlib", data),
            new Skill(SeedId("5", 29), "Seaborn", data),
            new Skill(SeedId("5", 30), "Scipy", data),
            new Skill(SeedId("5", 31), "Statsmodels", data),
            new Skill(SeedId("5", 32), "Scikit-learn", data),
            new Skill(SeedId("5", 33), "TensorFlow / PyTorch", data),
            new Skill(SeedId("5", 34), "ML / DL", data),
            new Skill(SeedId("5", 35), "AI", data),
            new Skill(SeedId("5", 36), "Figma", ux),
            new Skill(SeedId("5", 37), "Canva", ux),
            new Skill(SeedId("5", 38), "Adobe Photoshop", ux),
            new Skill(SeedId("5", 39), "Adobe Illustrator", ux),
            new Skill(SeedId("5", 40), "Adobe InDesign", ux),
            new Skill(SeedId("5", 41), "Projektowanie", ux),
            new Skill(SeedId("5", 42), "Wireframing", ux),
            new Skill(SeedId("5", 43), "Prototypowanie", ux),
            new Skill(SeedId("5", 44), "User flow", ux),
            new Skill(SeedId("5", 45), "Testy użyteczności", ux),
            new Skill(SeedId("5", 46), "SEM", marketing),
            new Skill(SeedId("5", 47), "Copywriting", marketing),
            new Skill(SeedId("5", 48), "Social media", marketing),
            new Skill(SeedId("5", 49), "Kampanie marketingowe", marketing),
            new Skill(SeedId("5", 50), "Reklama", marketing),
            new Skill(SeedId("5", 51), "Negocjacje", sales),
            new Skill(SeedId("5", 52), "Prezentacja produktu", sales),
            new Skill(SeedId("5", 53), "Obsługa klienta", sales),
            new Skill(SeedId("5", 54), "Obsługa reklamacji", sales),
            new Skill(SeedId("5", 55), "Komunikacja", sales),
            new Skill(SeedId("5", 56), "Salesforce", sales),
            new Skill(SeedId("5", 57), "HubSpot", sales),
            new Skill(SeedId("5", 58), "Budżetowanie", finance),
            new Skill(SeedId("5", 59), "Fakturacja", finance),
            new Skill(SeedId("5", 60), "Rozliczanie kosztów", finance),
            new Skill(SeedId("5", 61), "Rachunkowość", finance),
            new Skill(SeedId("5", 62), "Podatki", finance),
            new Skill(SeedId("5", 63), "Analiza finansowa", finance),
            new Skill(SeedId("5", 64), "Angielski", languages),
            new Skill(SeedId("5", 65), "Niemiecki", languages),
            new Skill(SeedId("5", 66), "Hiszpański", languages),
            new Skill(SeedId("5", 67), "Francuski", languages),
            new Skill(SeedId("5", 68), "Włoski", languages),
            new Skill(SeedId("5", 69), "Ukraiński", languages),
            new Skill(SeedId("5", 70), "Rosyjski", languages),
            new Skill(SeedId("5", 71), "Scrum / Agile", projects),
            new Skill(SeedId("5", 72), "Jira", projects),
            new Skill(SeedId("5", 73), "Confluence", projects),
            new Skill(SeedId("5", 74), "Miro", projects),
            new Skill(SeedId("5", 75), "Trello", projects),
            new Skill(SeedId("5", 76), "Analityczne myślenie", general),
            new Skill(SeedId("5", 77), "Kreatywność", general),
            new Skill(SeedId("5", 78), "Komunikacja pisemna", general),
            new Skill(SeedId("5", 79), "Skrupulatność", general),
            new Skill(SeedId("5", 80), "Prezentowanie wyników", general),
            new Skill(SeedId("5", 81), "Argumentacja", general),
            new Skill(SeedId("5", 82), "Python", data),
            new Skill(SeedId("5", 83), "SQL", data),
            new Skill(SeedId("5", 84), "Excel", finance));
    }

    private static Guid SeedId(string prefix, int number) => Guid.Parse($"{prefix}0000000-0000-4000-8000-{number:D12}");
}
