using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Offers;

internal static class CatalogEndpoints
{
    public static void Map(WebApplication app)
    {
        app.MapGet("/api/categories", ListCategories);
        app.MapGet("/api/skills", ListSkills);
    }

    private static async Task<IResult> ListCategories(PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var listedCategoryIds = database.Skills.Where(skill => skill.IsSelectable).Select(skill => skill.CategoryId);
        var items = await database.Categories.AsNoTracking()
            .Where(category => listedCategoryIds.Contains(category.CategoryId))
            .OrderBy(category => category.Name)
            .Select(category => new { category.CategoryId, category.Name, category.Description })
            .ToListAsync(cancellationToken);
        return Results.Ok(new { Items = items });
    }

    private static async Task<IResult> ListSkills(
        Guid? categoryId, string? search, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var query = database.Skills.AsNoTracking().Where(item => item.IsSelectable && (categoryId == null || item.CategoryId == categoryId));
        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = OfferQueries.SearchPattern(search);
            query = query.Where(item => EF.Functions.ILike(item.Name, pattern, "\\"));
        }

        var items = await query.OrderBy(item => item.Name)
            .Select(item => new { item.SkillId, item.Name, item.CategoryId })
            .ToListAsync(cancellationToken);
        return Results.Ok(new { Items = items });
    }
}
