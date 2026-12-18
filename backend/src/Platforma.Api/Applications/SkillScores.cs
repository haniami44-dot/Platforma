namespace Platforma.Api.Applications;

/// <summary>
/// Wynik skilla w zadaniu to średnia arytmetyczna procentów kryteriów przypisanych do tego skilla.
/// Wagi kryteriów zostają wyłącznie przy ogólnym wyniku zadania.
/// </summary>
internal static class SkillScores
{
    internal static decimal CriterionPercent(int levelNumber) => levelNumber / 3m * 100m;

    internal static IReadOnlyList<(Guid SkillId, decimal Score)> ForTask(
        IEnumerable<(Guid? SkillId, int LevelNumber)> criteria)
    {
        return criteria
            .Where(item => item.SkillId is Guid)
            .GroupBy(item => item.SkillId!.Value)
            .Select(group => (
                group.Key,
                Math.Round(group.Average(item => CriterionPercent(item.LevelNumber)), 2, MidpointRounding.AwayFromZero)))
            .ToList();
    }

    internal static decimal Average(IReadOnlyCollection<decimal> scores)
    {
        if (scores.Count == 0)
        {
            throw new ArgumentException("Brak obserwacji skilla.", nameof(scores));
        }

        return Math.Round(scores.Average(), 2, MidpointRounding.AwayFromZero);
    }
}
