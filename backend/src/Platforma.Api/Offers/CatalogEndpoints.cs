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

    private static async Task<IResult> ListCategories(PlatformaDbContext database, CancellationToken cancellationToken) =>
        Results.Ok(new { Items = await database.Categories.AsNoTracking().OrderBy(item => item.Name).ToListAsync(cancellationToken) });

    private static async Task<IResult> ListSkills(
        Guid? categoryId, string? search, PlatformaDbContext database, CancellationToken cancellationToken)
    {
        var query = database.Skills.AsNoTracking().Where(item => categoryId == null || item.CategoryId == categoryId);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var pattern = OfferQueries.SearchPattern(search);
            query = query.Where(item => EF.Functions.ILike(item.Name, pattern, "\\"));
        }

        return Results.Ok(new { Items = await query.OrderBy(item => item.Name).ToListAsync(cancellationToken) });
    }
}
