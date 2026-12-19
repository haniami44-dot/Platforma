using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Offers;

internal static class OfferEndpoints
{
    private static readonly string[] WorkModes = ["Remote", "Hybrid", "OnSite"];
    private static readonly string[] WorkDimensions = ["FullTime", "PartTime", "Internship"];
    private static readonly string[] Statuses = [Offer.Draft, Offer.Open, Offer.Closed];

    public static void Map(WebApplication app)
    {
        var offers = app.MapGroup("/api/offers");
        offers.MapGet("", List);
        offers.MapGet("/{offerId:guid}/logo", Logo);
        offers.MapGet("/{offerId:guid}", Get);
        offers.MapPost("", Create).RequireAuthorization();
        offers.MapPut("/{offerId:guid}", Update).RequireAuthorization();
        offers.MapDelete("/{offerId:guid}", Delete).RequireAuthorization();
        offers.MapPost("/{offerId:guid}/publish", Publish).RequireAuthorization();
        offers.MapPost("/{offerId:guid}/close", Close).RequireAuthorization();
        app.MapGet("/api/employers/me/offers", ListOwned).RequireAuthorization();
    }

    private static async Task<IResult> List(
        [AsParameters] OfferFilters filter, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var errors = OfferErrors.ValidatePage(filter.Page, filter.PageSize);
        ValidateWorkOptions(errors, filter.WorkMode, filter.WorkDimension);
        var skillIds = new HashSet<Guid>();
        foreach (var value in (filter.SkillIds ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (!Guid.TryParse(value, out var skillId))
            {
                errors["skillIds"] = ["Podaj identyfikatory umiejętności w formacie UUID."];
                break;
            }

            skillIds.Add(skillId);
        }

        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var query = database.Offers.Where(offer => offer.Status == Offer.Open && !offer.Employer.IsDemo);
        if (!string.IsNullOrWhiteSpace(filter.Search))
        {
            var pattern = OfferQueries.SearchPattern(filter.Search);
            query = query.Where(offer => EF.Functions.ILike(offer.Title, pattern, "\\") ||
                EF.Functions.ILike(offer.Description, pattern, "\\") || EF.Functions.ILike(offer.Position, pattern, "\\"));
        }

        if (!string.IsNullOrWhiteSpace(filter.City))
        {
            var pattern = OfferQueries.SearchPattern(filter.City);
            query = query.Where(offer => EF.Functions.ILike(offer.City, pattern, "\\"));
        }

        if (filter.WorkMode is not null)
        {
            query = query.Where(offer => offer.WorkMode == filter.WorkMode);
        }

        if (filter.WorkDimension is not null)
        {
            query = query.Where(offer => offer.WorkDimension == filter.WorkDimension);
        }

        if (filter.CategoryId is not null)
        {
            query = query.Where(offer => offer.CategoryId == filter.CategoryId);
        }

        if (skillIds.Count > 0)
        {
            var ids = skillIds.ToArray();
            query = query.Where(offer => offer.Task != null &&
                offer.Task.Skills.Any(skill => ids.Contains(skill.SkillId)));
        }

        return await OfferQueries.Paginate(query.WithPreview().OrderByDescending(offer => offer.CreatedAt)
            .ThenBy(offer => offer.OfferId).WithApplicationCounts(database), filter.Page ?? 1, OfferErrors.PageSize(filter.PageSize),
            OfferResponses.Public, cancellationToken);
    }

    private static async Task<IResult> Get(
        Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var viewerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        var offer = await database.Offers.WithPreview().Where(item => item.OfferId == offerId &&
            ((item.Status == Offer.Open && !item.Employer.IsDemo) || item.EmployerId == viewerId)).WithApplicationCounts(database)
            .SingleOrDefaultAsync(cancellationToken);
        return offer is null ? OfferErrors.NotFound() : Results.Ok(OfferResponses.Public(offer));
    }

    private static async Task<IResult> Logo(
        Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var viewerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        var employerId = await database.Offers.AsNoTracking()
            .Where(item => item.OfferId == offerId &&
                ((item.Status == Offer.Open && !item.Employer.IsDemo) || item.EmployerId == viewerId))
            .Select(item => (Guid?)item.EmployerId)
            .SingleOrDefaultAsync(cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.NotFound();
        }

        var logo = await database.EmployerLogos.AsNoTracking()
            .SingleOrDefaultAsync(item => item.EmployerId == employerId, cancellationToken);
        return logo is null ? OfferErrors.NotFound() : Results.File(logo.Bytes, logo.ContentType);
    }

    private static async Task<IResult> ListOwned(
        string? status, int? page, int? pageSize, ClaimsPrincipal principal,
        PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        var errors = OfferErrors.ValidatePage(page, pageSize);
        if (status is not null && !Statuses.Contains(status))
        {
            errors["status"] = ["Nieprawidłowy status oferty."];
        }

        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var query = database.Offers.AsNoTracking().Include(offer => offer.Task)
            .Where(offer => offer.EmployerId == employerId && (status == null || offer.Status == status))
            .OrderByDescending(offer => offer.CreatedAt).ThenBy(offer => offer.OfferId);
        return await OfferQueries.Paginate(query.WithApplicationCounts(database), page ?? 1, OfferErrors.PageSize(pageSize),
            OfferResponses.Employer, cancellationToken);
    }

    private static async Task<IResult> Create(
        OfferRequest request, ClaimsPrincipal principal, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null || !await IsApproved(employerId.Value, database, cancellationToken))
        {
            return OfferErrors.Forbidden();
        }

        var errors = await Validate(request, database, cancellationToken);
        var skillIds = request.SkillIds?.Distinct().ToArray() ?? [];
        if (await TaskEndpoints.ValidateSkills(skillIds, [], database, cancellationToken) is { } skillError)
        {
            errors["skillIds"] = [skillError];
        }
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        var offer = new Offer
        {
            OfferId = Guid.NewGuid(), EmployerId = employerId.Value,
            CreatedAt = DateTime.UtcNow, DraftSkillIds = skillIds
        };
        Apply(offer, request);
        database.Offers.Add(offer);
        await database.SaveChangesAsync(cancellationToken);
        var saved = await LoadPreview(offer.OfferId, database, cancellationToken);
        return Results.Created($"/api/offers/{offer.OfferId}", OfferResponses.Public(saved));
    }

    private static async Task<IResult> Update(
        Guid offerId, OfferRequest request, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOwnedOffer(offerId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        var errors = await Validate(request, database, cancellationToken);
        if (errors.Count > 0)
        {
            return OfferErrors.Validation(errors);
        }

        if (request.ApplicationLimit is { } limit &&
            limit < await OfferQueries.ApplicationCount(offerId, database, cancellationToken))
        {
            return OfferErrors.InvalidState("Limit nie może być niższy niż liczba złożonych aplikacji.");
        }

        if (request.SkillIds is { } requestedSkills)
        {
            if (offer.Status != Offer.Draft ||
                await OfferQueries.ApplicationCount(offerId, database, cancellationToken) > 0)
            {
                return OfferErrors.InvalidState("Umiejętności można zmieniać tylko w szkicu bez zgłoszeń.");
            }

            var task = await database.Tasks.Include(item => item.Skills).Include(item => item.Criteria)
                .AsSplitQuery().SingleOrDefaultAsync(item => item.OfferId == offerId, cancellationToken);
            var selected = requestedSkills.Distinct().ToArray();
            var previous = task?.Skills.Select(item => item.SkillId).ToArray() ?? offer.DraftSkillIds;
            if (await TaskEndpoints.ValidateSkills(selected, previous, database, cancellationToken) is { } skillError)
            {
                return OfferErrors.Validation(new() { ["skillIds"] = [skillError] });
            }

            if (task is null)
            {
                offer.DraftSkillIds = selected;
            }
            else if (!selected.ToHashSet().SetEquals(previous))
            {
                database.RemoveRange(task.Skills.Where(item => !selected.Contains(item.SkillId)).ToArray());
                database.AddRange(selected.Except(previous).Select(skillId => new TaskSkill
                {
                    TaskId = task.TaskId, SkillId = skillId
                }));
                foreach (var criterion in task.Criteria)
                {
                    if (criterion.SkillId is { } linkedSkillId && !selected.Contains(linkedSkillId))
                    {
                        criterion.SkillId = null;
                    }
                }
                task.UpdatedAt = DateTime.UtcNow;
            }
        }

        Apply(offer, request);
        await database.SaveChangesAsync(cancellationToken);
        var saved = await LoadPreview(offerId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(OfferResponses.Public(saved));
    }

    private static async Task<IResult> Delete(Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOwnedOffer(offerId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        if (await OfferQueries.ApplicationCount(offerId, database, cancellationToken) > 0)
        {
            return OfferErrors.InvalidState("Oferta ma już aplikacje. Możesz ją zamknąć.");
        }

        database.Offers.Remove(offer);
        await database.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.NoContent();
    }

    private static Task<IResult> Publish(Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken) => ChangeStatus(offerId, Offer.Open, principal, database, cancellationToken);

    private static Task<IResult> Close(Guid offerId, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken) => ChangeStatus(offerId, Offer.Closed, principal, database, cancellationToken);

    private static async Task<IResult> ChangeStatus(
        Guid offerId, string status, ClaimsPrincipal principal, PlatformaDbContext database,
        CancellationToken cancellationToken)
    {
        var employerId = await OfferQueries.ViewerId(principal, database, cancellationToken);
        if (employerId is null)
        {
            return OfferErrors.Forbidden();
        }

        await using var transaction = await database.Database.BeginTransactionAsync(cancellationToken);
        var offer = await OfferQueries.LockOwnedOffer(offerId, employerId.Value, database, cancellationToken);
        if (offer is null)
        {
            return OfferErrors.NotFound();
        }

        if (status == Offer.Open)
        {
            if (!await IsApproved(employerId.Value, database, cancellationToken))
            {
                return OfferErrors.Forbidden();
            }

            if (offer.Status != Offer.Draft)
            {
                return OfferErrors.InvalidState("Opublikować można tylko szkic oferty.");
            }

            var task = await database.Tasks.AsNoTracking().WithPreview()
                .SingleOrDefaultAsync(item => item.OfferId == offerId, cancellationToken);
            if (task is null || task.Skills.Count == 0 || task.Criteria.Sum(item => item.Weight) != 100 ||
                task.Criteria.Any(item => item.Levels.Count != 4))
            {
                return OfferErrors.InvalidState("Przed publikacją uzupełnij zadanie i jego rubrykę.");
            }

            var taskSkills = task.Skills.Select(item => item.SkillId).ToHashSet();
            if (task.Criteria.Any(item => item.SkillId is { } skillId && !taskSkills.Contains(skillId)))
            {
                return OfferErrors.InvalidState("Kryterium ma przypisaną umiejętność spoza zadania.");
            }

            var missing = task.Skills
                .Where(item => task.Criteria.All(criterion => criterion.SkillId != item.SkillId))
                .Select(item => item.Skill.Name)
                .Order()
                .ToArray();
            if (missing.Length > 0)
            {
                return OfferErrors.InvalidState(
                    "Przypisz każdą wymaganą umiejętność do co najmniej jednego kryterium: " + string.Join(", ", missing) + ".");
            }
        }

        if (offer.Status != status)
        {
            offer.Status = status;
            offer.UpdatedAt = DateTime.UtcNow;
            await database.SaveChangesAsync(cancellationToken);
        }

        var saved = await LoadPreview(offerId, database, cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return Results.Ok(OfferResponses.Public(saved));
    }

    private static Task<OfferWithCounts> LoadPreview(Guid offerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Offers.WithPreview().Where(item => item.OfferId == offerId).WithApplicationCounts(database).SingleAsync(cancellationToken);

    private static Task<bool> IsApproved(Guid employerId, PlatformaDbContext database, CancellationToken cancellationToken) =>
        database.Employers.AnyAsync(profile => profile.UserId == employerId && profile.IsApproved, cancellationToken);

    private static async Task<Dictionary<string, string[]>> Validate(
        OfferRequest request, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var errors = new Dictionary<string, string[]>();
        OfferErrors.Require(errors, "title", request.Title);
        OfferErrors.Require(errors, "description", request.Description);
        OfferErrors.Require(errors, "position", request.Position);
        OfferErrors.Require(errors, "city", request.City);
        OfferErrors.Require(errors, "workMode", request.WorkMode);
        OfferErrors.Require(errors, "workDimension", request.WorkDimension);
        ValidateWorkOptions(errors, request.WorkMode, request.WorkDimension);

        if (request.ApplicationLimit is <= 0)
        {
            errors["applicationLimit"] = ["Limit musi być dodatni."];
        }

        if (request.CategoryId is { } categoryId &&
            !await database.Categories.AnyAsync(category => category.CategoryId == categoryId, cancellationToken))
        {
            errors["categoryId"] = ["Nie znaleziono kategorii."];
        }

        return errors;
    }

    private static void ValidateWorkOptions(Dictionary<string, string[]> errors, string? mode, string? dimension)
    {
        if (mode is not null && !WorkModes.Contains(mode))
        {
            errors["workMode"] = ["Nieprawidłowy tryb pracy."];
        }

        if (dimension is not null && !WorkDimensions.Contains(dimension))
        {
            errors["workDimension"] = ["Nieprawidłowy wymiar pracy."];
        }
    }

    private static void Apply(Offer offer, OfferRequest request)
    {
        offer.Title = request.Title!.Trim();
        offer.Description = request.Description!.Trim();
        offer.Position = request.Position!.Trim();
        offer.City = request.City!.Trim();
        offer.WorkMode = request.WorkMode!;
        offer.WorkDimension = request.WorkDimension!;
        offer.ApplicationLimit = request.ApplicationLimit;
        offer.CategoryId = request.CategoryId;
        offer.UpdatedAt = DateTime.UtcNow;
    }
}

internal sealed record OfferFilters(
    string? Search, string? City, string? WorkMode, string? WorkDimension, Guid? CategoryId, string? SkillIds,
    int? Page, int? PageSize);

internal sealed record OfferRequest(
    string? Title, string? Description, string? Position, string? City, string? WorkMode, string? WorkDimension,
    int? ApplicationLimit, Guid? CategoryId, Guid[]? SkillIds = null);
