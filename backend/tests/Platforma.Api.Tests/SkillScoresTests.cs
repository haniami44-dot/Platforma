using Platforma.Api.Applications;
using Xunit;

namespace Platforma.Api.Tests;

public class SkillScoresTests
{
    private static readonly Guid Python = Guid.Parse("50000000-0000-4000-8000-000000000001");
    private static readonly Guid Sql = Guid.Parse("50000000-0000-4000-8000-000000000006");

    [Fact]
    public void ManyCriteria_AverageWithoutWeights()
    {
        var scores = SkillScores.ForTask([
            (Python, 2),
            (Python, 3),
            (Python, 1)
        ]);

        var score = Assert.Single(scores);
        Assert.Equal(Python, score.SkillId);
        Assert.Equal(66.67m, score.Score);
    }

    [Fact]
    public void ZeroLevels_AreZeroPercent()
    {
        var scores = SkillScores.ForTask([(Python, 0), (Python, 0)]);

        Assert.Equal(0m, Assert.Single(scores).Score);
    }

    [Fact]
    public void SeveralSkills_EachGetsOwnAverage()
    {
        var scores = SkillScores.ForTask([
            (Python, 3),
            (Python, 1),
            (Sql, 2)
        ]).OrderBy(item => item.SkillId).ToList();

        Assert.Equal(2, scores.Count);
        Assert.Equal(66.67m, scores.Single(item => item.SkillId == Python).Score);
        Assert.Equal(66.67m, scores.Single(item => item.SkillId == Sql).Score);
    }

    [Fact]
    public void CriteriaWithoutSkill_DoNotCreateObservations()
    {
        var scores = SkillScores.ForTask([
            (null, 3),
            (null, 0),
            (Python, 2)
        ]);

        var score = Assert.Single(scores);
        Assert.Equal(Python, score.SkillId);
        Assert.Equal(66.67m, score.Score);
    }

    [Fact]
    public void NoMappedCriteria_ProduceNoObservations()
    {
        Assert.Empty(SkillScores.ForTask([(null, 3), (null, 1)]));
    }

    [Fact]
    public void SeveralTasks_ProfileAverageIncludesEveryObservation()
    {
        Assert.Equal(72.23m, SkillScores.Average([66.67m, 77.78m]));
        Assert.Equal(72.25m, SkillScores.Average([66.70m, 77.80m]));
        Assert.Equal(0m, SkillScores.Average([0m, 0m]));
    }
}
