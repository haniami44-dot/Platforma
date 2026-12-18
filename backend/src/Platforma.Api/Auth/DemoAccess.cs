using Microsoft.EntityFrameworkCore;
using Platforma.Api.Applications;
using Platforma.Api.Data;
using Platforma.Api.Offers;
using Platforma.Api.Users;

namespace Platforma.Api.Auth;

/// <summary>
/// Każde wejście w demo dostaje własnego rekrutera, własnych fikcyjnych kandydatów i kopię ofert.
/// Testerzy nie widzą swoich nawzajem wierszy, bo obowiązują te same sprawdzenia właściciela co przy zwykłym koncie.
/// </summary>
internal static class DemoAccess
{
    internal const string RateLimitPolicy = "demo-login";
    internal const string EmailDomain = "@demo.jobproof.invalid";

    private const string CompanyName = "Firma DEMO";

    internal static bool IsDemoEmail(string email) =>
        email.EndsWith(EmailDomain, StringComparison.Ordinal);

    public static void Map(RouteGroupBuilder auth)
    {
        auth.MapPost("/demo", Start).RequireRateLimiting(RateLimitPolicy);
        auth.MapPost("/demo/reset", Reset).RequireAuthorization().RequireRateLimiting(RateLimitPolicy);
    }

    private static async Task<IResult> Start(
        HttpContext context, PlatformaDbContext database, LoginSessions sessions, CancellationToken cancellationToken)
    {
        var currentId = UserEndpoints.UserId(context.User);
        if (currentId is not null)
        {
            var current = await database.Users.Include(user => user.Employer)
                .SingleOrDefaultAsync(user => user.UserId == currentId, cancellationToken);
            if (current?.DemoWorkspaceId is null || current.Employer is not { IsDemo: true })
            {
                return AuthHttp.Error(409, "DEMO_REQUIRES_LOGOUT", "Wyloguj się, aby otworzyć konto demonstracyjne.");
            }

            var reset = await Reseed(database, current, cancellationToken);
            return reset ?? Results.NoContent();
        }

        await RemoveStale(database, cancellationToken);
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var now = DateTime.UtcNow;
        var workspaceId = Guid.NewGuid();
        var employer = NewEmployer(workspaceId, now);
        database.Users.Add(employer);
        var session = sessions.Prepare(employer.UserId);
        await SeedWorkspace(database, employer, workspaceId, now, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        sessions.Issue(context, session);
        return Results.NoContent();
    }

    private static async Task<IResult> Reset(
        HttpContext context, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var currentId = UserEndpoints.UserId(context.User);
        if (currentId is null)
        {
            return Results.Challenge();
        }

        var current = await database.Users.Include(user => user.Employer)
            .SingleOrDefaultAsync(user => user.UserId == currentId, cancellationToken);
        if (current?.DemoWorkspaceId is null || current.Employer is not { IsDemo: true })
        {
            return AuthHttp.Error(403, "FORBIDDEN", "To konto nie jest demonstracyjne.");
        }

        var reset = await Reseed(database, current, cancellationToken);
        return reset ?? Results.NoContent();
    }

    private static async Task<IResult?> Reseed(
        PlatformaDbContext database, UserAccount employer, CancellationToken cancellationToken)
    {
        var workspaceId = employer.DemoWorkspaceId!.Value;
        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            await RemoveWorkspaceData(database, workspaceId, employer.UserId, keepEmployer: true, cancellationToken);
        }
        catch (InvalidOperationException)
        {
            return AuthHttp.Error(409, "DEMO_RESET_BLOCKED",
                "Nie udało się przywrócić danych demonstracyjnych, bo są powiązane z kontem spoza demo.");
        }

        var now = DateTime.UtcNow;
        employer.FirstName = "Ewa";
        employer.LastName = "Demowska";
        employer.UpdatedAt = now;
        var profile = employer.Employer!;
        profile.CompanyName = CompanyName;
        profile.CompanyDescription = CompanyDescription;
        profile.Industry = "Usługi edukacyjne";
        profile.RecruiterFirstName = "Ewa";
        profile.RecruiterLastName = "Demowska";
        profile.IsApproved = true;
        profile.IsDemo = true;
        profile.UpdatedAt = now;
        await SeedWorkspace(database, employer, workspaceId, now, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return null;
    }

    private static async Task SeedWorkspace(
        PlatformaDbContext database, UserAccount employer, Guid workspaceId, DateTime now, CancellationToken cancellationToken)
    {
        var klara = NewStudent(workspaceId, "k1", "Klara", "Wzorcowa", "Analiza danych", now);
        var tomek = NewStudent(workspaceId, "k2", "Tomek", "Przykład", "Analiza danych", now);
        var nina = NewStudent(workspaceId, "k3", "Nina", "Szablon", "Marketing", now);
        database.Users.AddRange(klara, tomek, nina);
        await database.SaveChangesAsync(cancellationToken);

        var offers = new[]
        {
            DataOffer(employer.UserId, klara, tomek, now),
            MarketingOffer(employer.UserId, nina, now),
            DraftOffer(employer.UserId, now)
        };
        database.Offers.AddRange(offers);
        await database.SaveChangesAsync(cancellationToken);
        database.SkillEvidence.AddRange(offers.SelectMany(EvidenceFor));
        await database.SaveChangesAsync(cancellationToken);
    }

    private static IEnumerable<StudentSkillEvidence> EvidenceFor(Offer offer)
    {
        if (offer.Task is null)
        {
            yield break;
        }

        foreach (var application in offer.Task.Applications)
        {
            var evaluation = application.Submission?.Evaluation;
            if (evaluation is null)
            {
                continue;
            }

            foreach (var (skillId, score) in SkillScores.ForTask(
                evaluation.Criteria.Select(item => (item.Criterion.SkillId, item.Level.LevelNumber))))
            {
                yield return new StudentSkillEvidence
                {
                    ApplicationId = application.ApplicationId,
                    SkillId = skillId,
                    StudentId = application.StudentId,
                    TaskId = application.TaskId,
                    Score = score,
                    CreatedAt = evaluation.EvaluatedAt
                };
            }
        }
    }

    private static async Task RemoveStale(PlatformaDbContext database, CancellationToken cancellationToken)
    {
        try
        {
            var cutoff = DateTime.UtcNow.AddHours(-24);
            var now = DateTime.UtcNow;
            var stale = await database.Users.AsNoTracking()
                .Where(user => user.DemoWorkspaceId != null && user.Employer != null && user.Employer.IsDemo && user.CreatedAt < cutoff)
                .Where(user => !database.LoginSessions.Any(session => session.UserId == user.UserId && session.ExpiresAt > now))
                .OrderBy(user => user.CreatedAt)
                .Select(user => new { user.UserId, Workspace = user.DemoWorkspaceId!.Value })
                .Take(5)
                .ToListAsync(cancellationToken);
            foreach (var item in stale)
            {
                try
                {
                    await RemoveWorkspaceData(database, item.Workspace, item.UserId, keepEmployer: false, cancellationToken);
                }
                catch (InvalidOperationException)
                {
                    // Zostaw kopię, która ma powiązanie spoza demo, zamiast ruszać cudze wiersze.
                }
            }
        }
        catch (Exception)
        {
            // Sprzątanie starych kopii nie może blokować otwarcia nowej.
        }
    }

    private static async Task RemoveWorkspaceData(
        PlatformaDbContext database, Guid workspaceId, Guid employerId, bool keepEmployer, CancellationToken cancellationToken)
    {
        var employerIsDemo = await database.Employers.AnyAsync(
            item => item.UserId == employerId && item.IsDemo, cancellationToken);
        if (!employerIsDemo)
        {
            throw new InvalidOperationException("not-demo");
        }

        var taskIds = await database.Tasks.Where(task => task.Offer.EmployerId == employerId)
            .Select(task => task.TaskId).ToListAsync(cancellationToken);
        var hasForeignApplication = taskIds.Count > 0 && await database.Applications.AnyAsync(application =>
            taskIds.Contains(application.TaskId) &&
            !database.Users.Any(user => user.UserId == application.StudentId && user.DemoWorkspaceId == workspaceId),
            cancellationToken);
        if (hasForeignApplication)
        {
            throw new InvalidOperationException("foreign-demo-application");
        }

        var applicationIds = taskIds.Count == 0 ? [] : await database.Applications
            .Where(application => taskIds.Contains(application.TaskId))
            .Select(application => application.ApplicationId).ToListAsync(cancellationToken);
        var submissionIds = applicationIds.Count == 0 ? [] : await database.Submissions
            .Where(submission => applicationIds.Contains(submission.ApplicationId))
            .Select(submission => submission.SubmissionId).ToListAsync(cancellationToken);
        var evaluationIds = submissionIds.Count == 0 ? [] : await database.Evaluations
            .Where(evaluation => submissionIds.Contains(evaluation.SubmissionId))
            .Select(evaluation => evaluation.EvaluationId).ToListAsync(cancellationToken);
        var attachmentIds = submissionIds.Count == 0 ? [] : await database.Attachments
            .Where(attachment => submissionIds.Contains(attachment.SubmissionId))
            .Select(attachment => attachment.AttachmentId).ToListAsync(cancellationToken);
        var criterionIds = taskIds.Count == 0 ? [] : await database.Set<RubricCriterion>()
            .Where(criterion => taskIds.Contains(criterion.TaskId))
            .Select(criterion => criterion.CriterionId).ToListAsync(cancellationToken);

        if (evaluationIds.Count > 0)
        {
            await database.Set<CriterionEvaluation>().Where(item => evaluationIds.Contains(item.EvaluationId))
                .ExecuteDeleteAsync(cancellationToken);
            await database.Evaluations.Where(item => evaluationIds.Contains(item.EvaluationId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (attachmentIds.Count > 0)
        {
            await database.Set<AttachmentContent>().Where(item => attachmentIds.Contains(item.AttachmentId))
                .ExecuteDeleteAsync(cancellationToken);
            await database.Attachments.Where(item => attachmentIds.Contains(item.AttachmentId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (submissionIds.Count > 0)
        {
            await database.Submissions.Where(item => submissionIds.Contains(item.SubmissionId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (applicationIds.Count > 0)
        {
            await database.SkillEvidence.Where(item => applicationIds.Contains(item.ApplicationId))
                .ExecuteDeleteAsync(cancellationToken);
            await database.Applications.Where(item => applicationIds.Contains(item.ApplicationId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (criterionIds.Count > 0)
        {
            await database.Set<CriterionLevel>().Where(item => criterionIds.Contains(item.CriterionId))
                .ExecuteDeleteAsync(cancellationToken);
            await database.Set<RubricCriterion>().Where(item => criterionIds.Contains(item.CriterionId))
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (taskIds.Count > 0)
        {
            var materialIds = await database.TaskMaterials.Where(item => taskIds.Contains(item.TaskId))
                .Select(item => item.MaterialId).ToListAsync(cancellationToken);
            if (materialIds.Count > 0)
            {
                await database.Set<TaskMaterialContent>().Where(item => materialIds.Contains(item.MaterialId))
                    .ExecuteDeleteAsync(cancellationToken);
                await database.TaskMaterials.Where(item => materialIds.Contains(item.MaterialId))
                    .ExecuteDeleteAsync(cancellationToken);
            }

            await database.Set<TaskSkill>().Where(item => taskIds.Contains(item.TaskId)).ExecuteDeleteAsync(cancellationToken);
            await database.Tasks.Where(item => taskIds.Contains(item.TaskId)).ExecuteDeleteAsync(cancellationToken);
        }

        await database.Offers.Where(item => item.EmployerId == employerId).ExecuteDeleteAsync(cancellationToken);

        var marker = workspaceId.ToString("N");
        await database.EmailLoginLinks.Where(item => item.Email.Contains(marker)).ExecuteDeleteAsync(cancellationToken);

        var peopleIds = await database.Users
            .Where(user => user.DemoWorkspaceId == workspaceId && user.UserId != employerId)
            .Select(user => user.UserId).ToListAsync(cancellationToken);
        await DeleteAccountDependents(database, peopleIds, cancellationToken);
        if (peopleIds.Count > 0)
        {
            await database.Users.Where(item => peopleIds.Contains(item.UserId) && item.DemoWorkspaceId == workspaceId)
                .ExecuteDeleteAsync(cancellationToken);
        }

        if (!keepEmployer)
        {
            await DeleteAccountDependents(database, [employerId], cancellationToken);
            await database.EmployerLogos.Where(item => item.EmployerId == employerId).ExecuteDeleteAsync(cancellationToken);
            await database.Employers.Where(item => item.UserId == employerId && item.IsDemo).ExecuteDeleteAsync(cancellationToken);
            await database.Users.Where(item => item.UserId == employerId && item.DemoWorkspaceId == workspaceId)
                .ExecuteDeleteAsync(cancellationToken);
        }
    }

    private static async Task DeleteAccountDependents(
        PlatformaDbContext database, List<Guid> userIds, CancellationToken cancellationToken)
    {
        if (userIds.Count == 0)
        {
            return;
        }

        await database.LoginSessions.Where(item => userIds.Contains(item.UserId)).ExecuteDeleteAsync(cancellationToken);
        await database.EmailLoginLinks.Where(item => item.UserId != null && userIds.Contains(item.UserId.Value))
            .ExecuteDeleteAsync(cancellationToken);
        await database.ExternalLogins.Where(item => userIds.Contains(item.UserId)).ExecuteDeleteAsync(cancellationToken);
        await database.StudentSkills.Where(item => userIds.Contains(item.StudentId)).ExecuteDeleteAsync(cancellationToken);
        await database.Students.Where(item => userIds.Contains(item.UserId)).ExecuteDeleteAsync(cancellationToken);
    }

    private static UserAccount NewEmployer(Guid workspaceId, DateTime now)
    {
        var userId = Guid.NewGuid();
        return new UserAccount
        {
            UserId = userId,
            Email = EmailFor(workspaceId, "rekruter"),
            EmailVerifiedAt = now,
            FirstName = "Ewa",
            LastName = "Demowska",
            CreatedAt = now,
            UpdatedAt = now,
            DemoWorkspaceId = workspaceId,
            Employer = new EmployerProfile
            {
                UserId = userId,
                CompanyName = CompanyName,
                CompanyDescription = CompanyDescription,
                Industry = "Usługi edukacyjne",
                RecruiterFirstName = "Ewa",
                RecruiterLastName = "Demowska",
                IsApproved = true,
                IsDemo = true,
                CreatedAt = now,
                UpdatedAt = now
            }
        };
    }

    private static UserAccount NewStudent(
        Guid workspaceId, string suffix, string firstName, string lastName, string field, DateTime now)
    {
        var userId = Guid.NewGuid();
        return new UserAccount
        {
            UserId = userId,
            Email = EmailFor(workspaceId, suffix),
            EmailVerifiedAt = now,
            FirstName = firstName,
            LastName = lastName,
            CreatedAt = now,
            UpdatedAt = now,
            DemoWorkspaceId = workspaceId,
            Student = new StudentProfile
            {
                UserId = userId,
                University = "Uczelnia Przykładowa",
                FieldOfStudy = field,
                TermsAcceptedAt = now,
                CreatedAt = now,
                UpdatedAt = now
            }
        };
    }

    private static string EmailFor(Guid workspaceId, string suffix) =>
        $"demo-{workspaceId:N}-{suffix}{EmailDomain}";

    private static Offer DataOffer(Guid employerId, UserAccount klara, UserAccount tomek, DateTime now)
    {
        var taskId = Guid.NewGuid();
        var offer = OfferShell(employerId, Category(5), "Analiza sprzedaży kawy", DataOfferDescription,
            "Młodszy analityk danych", "Kraków", "Hybrid", "Internship", Offer.Open, now);
        var task = TaskShell(taskId, offer,
            "Wnioski ze sprzedaży czterech kawiarni",
            "Dostajesz fikcyjny zbiór sprzedaży kawy z sześciu miesięcy. Masz wyciągnąć wnioski i zaproponować promocję za 800 zł.",
            DataTaskDescription, 120, ["pdf", "xlsx", "sql", "csv"], now);
        task.Skills.Add(SkillLink(taskId, Skill(83)));
        task.Skills.Add(SkillLink(taskId, Skill(7)));
        task.Skills.Add(SkillLink(taskId, Skill(8)));
        var sql = Criterion(taskId, "Zapytanie SQL", "Przychód i sztuki policzone tak, żeby wynik dało się powtórzyć.", 40, 1, Skill(83),
            "Brak zapytania albo wynik nie odpowiada na pytanie o przychód.",
            "Jest zapytanie, ale brakuje grupowania, filtra albo wyniku nie da się odczytać.",
            "Zapytanie liczy przychód i sztuki. Zostaje drobna luka w interpretacji.",
            "Zapytanie jest poprawne, a trzy najlepsze produkty wynikają wprost z liczb.");
        var excel = Criterion(taskId, "Porównanie w Excelu", "Poranek i popołudnie porównane na liczbach, nie na wrażeniu.", 30, 2, Skill(7),
            "Brak tabeli albo porównanie nie dotyczy podanych godzin.",
            "Tabela jest, ale liczy tylko jedną miarę albo myli sztuki z przychodem.",
            "Porównanie poranka i popołudnia jest policzone, z jedną brakującą miarą.",
            "Są przychód, udział drożdżówki i średnia wartość godziny, spójne z zapytaniem.");
        var report = Criterion(taskId, "Wykres i rekomendacja", "Power BI albo opis wykresu oraz rekomendacja na mały budżet.", 30, 3, Skill(8),
            "Brak rekomendacji albo nie wynika ona z danych.",
            "Rekomendacja jest ogólna i nie wskazuje kawiarni ani produktu.",
            "Rekomendacja wskazuje konkretny produkt i kawiarnię, a wykres jest tylko opisany.",
            "Wykres pokazuje słabą kawiarnię, a rekomendacja mieści się w 800 zł i pracy jednej osoby.");
        task.Criteria.Add(sql);
        task.Criteria.Add(excel);
        task.Criteria.Add(report);
        task.Applications.Add(Reviewed(task, klara, now.AddDays(-6), DataStrongAnswer, sql, excel, report, 3, 2, 2,
            "Grupowanie po produkcie jest poprawne i da się je powtórzyć.",
            "Poranek i popołudnie są policzone. Brakuje rozbicia na dni tygodnia.",
            "Dworcowa jest wskazana poprawnie. Wykres nie rozdziela dni tygodnia.",
            "Analiza da się powtórzyć. Rekomendacja jest konkretna i mieści się w małym budżecie."));
        task.Applications.Add(Waiting(task, tomek, now.AddDays(-2), DataPendingAnswer));
        return offer;
    }

    private static Offer MarketingOffer(Guid employerId, UserAccount nina, DateTime now)
    {
        var taskId = Guid.NewGuid();
        var offer = OfferShell(employerId, Category(2), "Marketing małego sklepu odzieżowego", MarketingOfferDescription,
            "Osoba od social mediów", "Gdańsk", "Hybrid", "PartTime", Offer.Open, now);
        var task = TaskShell(taskId, offer,
            "Trzy tygodnie dla kapsuły wiosennej",
            "Mały sklep ma 12 nowych sztuk i 300 zł. Zaplanuj, jak zwiększyć zainteresowanie bez agencji i bez płatnych reklam.",
            MarketingTaskDescription, 90, ["pdf", "pptx", "docx"], now);
        task.Skills.Add(SkillLink(taskId, Skill(48)));
        task.Skills.Add(SkillLink(taskId, Skill(49)));
        task.Skills.Add(SkillLink(taskId, Skill(77)));
        task.Criteria.Add(Criterion(taskId, "Plan social media", "Konkretne publikacje na trzy tygodnie, możliwe dla jednej osoby.", 40, 1, Skill(48),
            "Brak planu albo publikacje nie dotyczą sklepu.",
            "Są pojedyncze pomysły, bez kolejności i bez terminów.",
            "Jest plan na trzy tygodnie, ale część publikacji wymaga zespołu albo budżetu, którego sklep nie ma.",
            "Sześć publikacji da się zrobić telefonem, w podanej kolejności, bez agencji."));
        task.Criteria.Add(Criterion(taskId, "Kampania przy małym budżecie", "Jedno działanie do 300 zł i sposób, żeby poznać, czy zadziałało.", 35, 2, Skill(49),
            "Brak działania albo budżet jest wielokrotnie wyższy niż 300 zł.",
            "Działanie jest, ale nie wiadomo, po czym poznać efekt.",
            "Działanie mieści się w budżecie. Miara efektu jest tylko częściowo określona.",
            "Jedno działanie, koszt i prosta miara (zapisane komentarze, wiadomości, wizyty) są podane wprost."));
        task.Criteria.Add(Criterion(taskId, "Pomysł na mały sklep", "Treść pasuje do jednej właścicielki i lokalnych odbiorców.", 25, 3, Skill(77),
            "Pomysł pasuje do dużej sieci, a nie do sklepu z jedną osobą.",
            "Pomysł jest poprawny, ale mógłby dotyczyć dowolnej firmy.",
            "Widać sklep i lokalnych odbiorców, a jeden element jest zbyt ogólny.",
            "Pomysł korzysta z ograniczeń sklepu: jedna osoba, 12 sztuk, lokalna grupa."));
        task.Applications.Add(Waiting(task, nina, now.AddDays(-1), MarketingPendingAnswer));
        return offer;
    }

    private static Offer DraftOffer(Guid employerId, DateTime now) =>
        OfferShell(employerId, null, "Szkic — praktyki w biurze",
            "Szkic oferty do dokończenia w kreatorze. Nie publikuj go, jeśli chcesz tylko przejść scenariusz tworzenia nowego zadania.",
            "Praktykant biurowy", "Warszawa", "OnSite", "Internship", Offer.Draft, now);

    private static Offer OfferShell(
        Guid employerId, Guid? categoryId, string title, string description, string position, string city,
        string workMode, string workDimension, string status, DateTime now) => new()
    {
        OfferId = Guid.NewGuid(),
        EmployerId = employerId,
        CategoryId = categoryId,
        Title = title,
        Description = description,
        Position = position,
        City = city,
        WorkMode = workMode,
        WorkDimension = workDimension,
        Status = status,
        CreatedAt = now,
        UpdatedAt = now
    };

    private static RecruitmentTask TaskShell(
        Guid taskId, Offer offer, string title, string preliminary, string detailed, int minutes, string[] formats, DateTime now)
    {
        var task = new RecruitmentTask
        {
            TaskId = taskId,
            OfferId = offer.OfferId,
            Offer = offer,
            Title = title,
            PreliminaryDescription = preliminary,
            DetailedDescription = detailed,
            PassThreshold = 70,
            TimeLimitMinutes = minutes,
            Deadline = now.AddDays(21),
            ResponseFormat = formats,
            MaxFileSizeBytes = RecruitmentTask.DefaultMaxFileSize,
            CreatedAt = now,
            UpdatedAt = now
        };
        offer.Task = task;
        return task;
    }

    private static TaskSkill SkillLink(Guid taskId, Guid skillId) =>
        new() { TaskId = taskId, SkillId = skillId, RequiredLevel = 2 };

    private static RubricCriterion Criterion(
        Guid taskId, string name, string description, int weight, int order, Guid skillId,
        string level0, string level1, string level2, string level3)
    {
        var criterionId = Guid.NewGuid();
        var criterion = new RubricCriterion
        {
            CriterionId = criterionId,
            TaskId = taskId,
            Name = name,
            Description = description,
            Weight = weight,
            SortOrder = order,
            SkillId = skillId
        };
        var texts = new[] { level0, level1, level2, level3 };
        for (var number = 0; number <= 3; number++)
        {
            criterion.Levels.Add(new CriterionLevel
            {
                CriterionLevelId = Guid.NewGuid(),
                CriterionId = criterionId,
                LevelNumber = number,
                Description = texts[number]
            });
        }

        return criterion;
    }

    private static Application Waiting(RecruitmentTask task, UserAccount student, DateTime submitted, string answer)
    {
        var started = submitted.AddHours(-3);
        var application = new Application
        {
            ApplicationId = Guid.NewGuid(),
            StudentId = student.UserId,
            Student = student.Student!,
            TaskId = task.TaskId,
            Task = task,
            Status = Application.SubmittedForReview,
            AppliedAt = started.AddHours(-2),
            StartedAt = started,
            EndsAt = started.AddMinutes(task.TimeLimitMinutes),
            SubmittedAt = submitted
        };
        application.Submission = new Submission
        {
            SubmissionId = Guid.NewGuid(),
            ApplicationId = application.ApplicationId,
            Application = application,
            Description = answer,
            SubmittedAt = submitted,
            IsLate = false
        };
        return application;
    }

    private static Application Reviewed(
        RecruitmentTask task, UserAccount student, DateTime submitted, string answer,
        RubricCriterion first, RubricCriterion second, RubricCriterion third,
        int firstLevel, int secondLevel, int thirdLevel,
        string firstComment, string secondComment, string thirdComment, string feedback)
    {
        var application = Waiting(task, student, submitted, answer);
        var submission = application.Submission ?? throw new InvalidOperationException("Brak zgłoszenia demo.");
        application.Status = Application.ProcessFinished;
        var scores = new (RubricCriterion Criterion, int Level, string Comment)[]
        {
            (first, firstLevel, firstComment), (second, secondLevel, secondComment), (third, thirdLevel, thirdComment)
        };
        var result = Math.Round(scores.Sum(item => item.Criterion.Weight * item.Level) / 3m, 2, MidpointRounding.AwayFromZero);
        var evaluationId = Guid.NewGuid();
        submission.Evaluation = new Evaluation
        {
            EvaluationId = evaluationId,
            SubmissionId = submission.SubmissionId,
            EvaluatorId = task.Offer.EmployerId,
            PercentageResult = result,
            IsPassed = result >= task.PassThreshold,
            Feedback = feedback,
            EvaluatedAt = submitted.AddHours(5),
            Criteria = scores.Select(item =>
            {
                var level = item.Criterion.Levels.Single(entry => entry.LevelNumber == item.Level);
                return new CriterionEvaluation
                {
                    CriterionEvaluationId = Guid.NewGuid(),
                    EvaluationId = evaluationId,
                    CriterionId = item.Criterion.CriterionId,
                    Criterion = item.Criterion,
                    CriterionLevelId = level.CriterionLevelId,
                    Level = level,
                    Comment = item.Comment
                };
            }).ToList()
        };
        return application;
    }

    private static Guid Category(int number) => Guid.Parse($"c0000000-0000-4000-8000-{number:D12}");

    private static Guid Skill(int number) => Guid.Parse($"50000000-0000-4000-8000-{number:D12}");

    private const string CompanyDescription =
        "Firma DEMO służy wyłącznie do testów panelu rekrutera. Oferty, zadania i kandydaci są fikcyjni. " +
        "To konto nie widzi danych prawdziwych firm ani kandydatów.";

    private const string DataOfferDescription =
        "Fikcyjna sieć czterech kawiarni szuka osoby, która przeczyta sprzedaż z ostatnich sześciu miesięcy " +
        "i wskaże, co promować w kolejnym. Praca jest samodzielna, na stażu, bez zespołu analityków.";

    private const string DataTaskDescription =
        """
        Zbiór nazywa się „Sprzedaż kawy — 6 miesięcy” i jest całkowicie fikcyjny. Ma około 4 800 wierszy, po jednym na produkt sprzedany w danej godzinie. Nie ma w nim danych klientów.

        Kolumny: data, godzina (0–23), kawiarnia (Cztery Dęby, Mostowa, Parkowa, Dworcowa), produkt (espresso, flat white, filtr, herbata, drożdżówka, kanapka), sztuki, wartosc_zl, dzielnica.

        Zrób trzy rzeczy:
        1. W SQL policz przychód i liczbę sztuk każdego produktu. Wskaż trzy produkty o najwyższym przychodzie.
        2. W Excelu porównaj poranek (godziny 7–11) z popołudniem (14–18): przychód, udział drożdżówki w sztukach i średnią wartość godziny.
        3. W Power BI, albo opisem wykresu, pokaż, która kawiarnia traci ruch po południu.

        Na końcu napisz rekomendację na kolejny miesiąc. Budżet promocji to 800 zł i czas jednej osoby. Rekomendacja ma wynikać z liczb.
        """;

    private const string DataStrongAnswer =
        """
        SQL: flat white 86 400 zł, espresso 71 200 zł, drożdżówka 39 800 zł. Grupuję po produkcie i sortuję po sumie wartosc_zl. Zwrotów w zbiorze nie ma.

        Excel: poranek ma przychód o 18% wyższy niż popołudnie. Drożdżówka to 31% sztuk rano i 9% po południu. Średnia wartość godziny spada po 14:00 głównie na Dworcowej.

        Wykres: słupki przychodu popołudniowego dla czterech kawiarni. Dworcowa jest wyraźnie najsłabsza, Parkowa trzyma poziom.

        Rekomendacja: przez miesiąc rano na Dworcowej dawać zestaw flat white i drożdżówka z kartką przy ladzie. Koszt druku i kawy na próbki mieści się w 800 zł. Efekt sprawdzę porównaniem sztuk drożdżówki sprzed i po, w godzinach 7–11.
        """;

    private const string DataPendingAnswer =
        """
        SQL: trzy produkty z najwyższym przychodem to flat white (86 400 zł), espresso (71 200 zł) i drożdżówka (39 800 zł). Zapytanie grupuje po produkcie i sortuje po sumie wartosc_zl. Nie odejmowałem zwrotów, bo nie ma takiej kolumny.

        Excel: rano przychód jest wyższy o około 18% niż po południu. Drożdżówka stanowi 31% sztuk rano i 9% po południu. Średniej wartości godziny nie policzyłem osobno dla każdej kawiarni.

        Power BI: nie zdążyłem złożyć raportu. Z tabeli widać, że kawiarnia Dworcowa ma słabe popołudnia.

        Rekomendacja: promować zestaw flat white i drożdżówka rano, bo te produkty już się sprzedają. Nie wiem, czy 800 zł wystarczy na ulotki.
        """;

    private const string MarketingOfferDescription =
        "Fikcyjny sklep „Nici i Guziki” prowadzi jedna osoba. W ofercie jest dwanaście wiosennych sztuk. " +
        "Szukamy kogoś, kto zwiększy zainteresowanie lokalnie, bez agencji i bez dużego budżetu.";

    private const string MarketingTaskDescription =
        """
        Sklep „Nici i Guziki” ma Instagram i jedną lokalną grupę na Facebooku. Właścicielka sama robi zdjęcia telefonem. Budżet na trzy tygodnie to 300 zł. Nie zakładaj płatnych reklam, influencera ani zespołu.

        Przygotuj:
        1. Sześć publikacji na trzy tygodnie: temat, kanał i po co ta publikacja.
        2. Jedno działanie poza publikacjami, które zmieści się w 300 zł.
        3. Sposób, po którym po trzech tygodniach poznasz, czy zainteresowanie wzrosło. Wystarczy miara, którą właścicielka odczyta sama: wiadomości, komentarze albo wizyty.

        Pisz tak, żeby dało się to zrobić po godzinach sklepu.
        """;

    private const string MarketingPendingAnswer =
        """
        Tydzień 1: zdjęcie witryny z dwunastoma sztukami i pytanie, którą rzecz ludzie chcą zobaczyć na sobie. Tydzień 2: trzy krótkie relacje z przymiarki, bez studia. Tydzień 3: post „ostatnie cztery sztuki” i podziękowanie dla osób, które napisały.

        Poza Instagramem poproszę lokalną grupę o jedną sobotnią przymiarkę przy sklepie. Druk ośmiu kartek A5 i kawa dla osób, które zostaną, mieszczą się w 300 zł. Nie biorę reklamy płatnej.

        Po trzech tygodniach porównam liczbę wiadomości o wiosennych sztukach z trzema tygodniami wcześniej. Nie mam jeszcze progu, od ilu wiadomości uznam, że plan się udał.
        """;
}
