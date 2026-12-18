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

        var template = model.Entity<TaskTemplate>();
        template.ToTable("task_templates");
        template.HasKey(item => item.TemplateId);
        template.Property(item => item.ResponseFormat).HasColumnType("jsonb");
        template.Property(item => item.CriteriaJson).HasColumnType("jsonb");
        template.Property(item => item.SkillIdsJson).HasColumnType("jsonb");
        template.HasIndex(item => new { item.CategoryName, item.SortOrder }).IsUnique();
        template.HasData(TaskTemplateCatalog.All.ToArray());

        var templateFile = model.Entity<TaskTemplateFile>();
        templateFile.ToTable("task_template_files");
        templateFile.HasKey(item => item.FileId);
        templateFile.Property(item => item.Bytes).HasColumnType("bytea");
        templateFile.HasIndex(item => new { item.TemplateId, item.FileName }).IsUnique();
        templateFile.HasOne<TaskTemplate>().WithMany().HasForeignKey(item => item.TemplateId)
            .OnDelete(DeleteBehavior.Cascade);

        var material = model.Entity<TaskMaterial>();
        material.ToTable("task_materials");
        material.HasKey(item => item.MaterialId);
        material.HasIndex(item => new { item.TaskId, item.FileName });
        material.HasOne<RecruitmentTask>().WithMany(item => item.Materials).HasForeignKey(item => item.TaskId)
            .OnDelete(DeleteBehavior.Cascade);

        var materialContent = model.Entity<TaskMaterialContent>();
        materialContent.ToTable("task_material_contents");
        materialContent.HasKey(item => item.MaterialId);
        materialContent.Property(item => item.Bytes).HasColumnType("bytea");
        materialContent.HasOne<TaskMaterial>().WithOne(item => item.Content)
            .HasForeignKey<TaskMaterialContent>(item => item.MaterialId)
            .OnDelete(DeleteBehavior.Cascade);

        // Identyfikatory słownika są stałe. Wycofane skille zostają w bazie (IsSelectable = false).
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
            new Category(sales, "Sprzedaż i obsługa klienta", "Sprzedaż i obsługa klienta"),
            new Category(data, "Analiza danych", "Analiza danych, statystyka i uczenie maszynowe"),
            new Category(ux, "UX/UI", "Projektowanie interfejsów i doświadczeń użytkownika"),
            new Category(finance, "Finanse, księgowość, bankowość", "Finanse, księgowość i bankowość"),
            new Category(languages, "Języki obce", "Języki obce"),
            new Category(projects, "Zarządzanie projektami", "Zarządzanie projektami i praca zespołowa"),
            new Category(general, "Skille ogólne", "Umiejętności przydatne niezależnie od dziedziny"));
        skill.HasData(
            new Skill(SeedId("5", 1), "Python", it),
            new Skill(SeedId("5", 2), "C#", it),
            Retired(3, ".NET", it),
            new Skill(SeedId("5", 4), "Java", it),
            new Skill(SeedId("5", 5), "Docker", it),
            new Skill(SeedId("5", 6), "SQL", it),
            new Skill(SeedId("5", 7), "Excel", data),
            new Skill(SeedId("5", 8), "Power BI", data),
            new Skill(SeedId("5", 9), "SEO", marketing),
            Retired(10, "Analiza", marketing),
            new Skill(SeedId("5", 11), "CRM", sales),
            Retired(12, "C / C++", it),
            new Skill(SeedId("5", 13), "JavaScript/TypeScript", it),
            Retired(14, "Spring Boot", it),
            Retired(15, "Angular", it),
            Retired(16, "React", it),
            Retired(17, "PostgreSQL", it),
            Retired(18, "Testowanie oprogramowania", it),
            Retired(19, "Git", it),
            Retired(20, "GitHub / GitLab", it),
            new Skill(SeedId("5", 21), "CI/CD", it),
            Retired(22, "AWS / Azure", it),
            Retired(23, "Kubernetes", it),
            new Skill(SeedId("5", 24), "Security", it),
            Retired(25, "Tableau", data),
            Retired(26, "NumPy", data),
            Retired(27, "Pandas", data),
            Retired(28, "Matplotlib", data),
            Retired(29, "Seaborn", data),
            Retired(30, "Scipy", data),
            Retired(31, "Statsmodels", data),
            Retired(32, "Scikit-learn", data),
            Retired(33, "TensorFlow / PyTorch", data),
            Retired(34, "ML / DL", data),
            Retired(35, "AI", data),
            new Skill(SeedId("5", 36), "Figma", ux),
            new Skill(SeedId("5", 37), "Canva", ux),
            Retired(38, "Adobe Photoshop", ux),
            Retired(39, "Adobe Illustrator", ux),
            Retired(40, "Adobe InDesign", ux),
            Retired(41, "Projektowanie", ux),
            new Skill(SeedId("5", 42), "Wireframing", ux),
            Retired(43, "Prototypowanie", ux),
            Retired(44, "User flow", ux),
            Retired(45, "Testy użyteczności", ux),
            Retired(46, "SEM", marketing),
            new Skill(SeedId("5", 47), "Copywriting", marketing),
            new Skill(SeedId("5", 48), "Social media", marketing),
            Retired(49, "Kampanie marketingowe", marketing),
            Retired(50, "Reklama", marketing),
            new Skill(SeedId("5", 51), "Negocjacje", sales),
            Retired(52, "Prezentacja produktu", sales),
            new Skill(SeedId("5", 53), "Obsługa klienta", sales),
            Retired(54, "Obsługa reklamacji", sales),
            new Skill(SeedId("5", 55), "Komunikacja", sales),
            Retired(56, "Salesforce", sales),
            Retired(57, "HubSpot", sales),
            Retired(58, "Budżetowanie", finance),
            Retired(59, "Fakturacja", finance),
            Retired(60, "Rozliczanie kosztów", finance),
            Retired(61, "Rachunkowość", finance),
            Retired(62, "Podatki", finance),
            Retired(63, "Analiza finansowa", finance),
            new Skill(SeedId("5", 64), "Angielski", languages),
            new Skill(SeedId("5", 65), "Niemiecki", languages),
            new Skill(SeedId("5", 66), "Hiszpański", languages),
            new Skill(SeedId("5", 67), "Francuski", languages),
            new Skill(SeedId("5", 68), "Włoski", languages),
            new Skill(SeedId("5", 69), "Ukraiński", languages),
            new Skill(SeedId("5", 70), "Rosyjski", languages),
            new Skill(SeedId("5", 71), "Scrum/Agile", projects),
            new Skill(SeedId("5", 72), "Jira", projects),
            Retired(73, "Confluence", projects),
            Retired(74, "Miro", projects),
            Retired(75, "Trello", projects),
            Retired(76, "Analityczne myślenie", general),
            Retired(77, "Kreatywność", general),
            Retired(78, "Komunikacja pisemna", general),
            Retired(79, "Skrupulatność", general),
            Retired(80, "Prezentowanie wyników", general),
            Retired(81, "Argumentacja", general),
            new Skill(SeedId("5", 82), "Python - analiza danych", data),
            Retired(83, "SQL", data),
            Retired(84, "Excel", finance));
    }

    private static Skill Retired(int number, string name, Guid categoryId) =>
        new(SeedId("5", number), name, categoryId, isSelectable: false);

    private static Guid SeedId(string prefix, int number) => Guid.Parse($"{prefix}0000000-0000-4000-8000-{number:D12}");
}
