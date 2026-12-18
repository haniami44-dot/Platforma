using System.IO.Compression;
using System.Xml.Linq;
using Platforma.Api.Offers;
using Xunit;

namespace Platforma.Api.Tests;

public class TaskTemplateTests
{
    private static readonly HashSet<int> Selectable =
    [
        1, 2, 4, 5, 6, 7, 8, 9, 11, 13, 21, 24, 36, 37, 42, 47, 48, 51, 53, 55, 64, 65, 66, 67, 68, 69, 70, 71, 72, 82
    ];

    [Fact]
    public void CatalogUsesOnlySelectableSkillsAndDoesNotAssignJira()
    {
        Assert.Equal(12, TaskTemplateCatalog.All.Count);
        var used = TaskTemplateCatalog.All.SelectMany(TaskTemplateCatalog.SkillIds)
            .Concat(TaskTemplateCatalog.All.SelectMany(TaskTemplateCatalog.Criteria)
                .Where(item => item.SkillId is not null)
                .Select(item => item.SkillId!.Value))
            .Select(id => int.Parse(id.ToString()[^12..]))
            .ToHashSet();

        Assert.DoesNotContain(72, used);
        Assert.Subset(Selectable, used);
        Assert.Contains(82, used);
        Assert.Contains(71, used);
    }

    [Fact]
    public void LanguageTemplateAssignsTheChosenLanguageToLanguageCriteria()
    {
        var template = TaskTemplateCatalog.All.Single(item => item.ChoosesLanguage);
        var criteria = TaskTemplateCatalog.Criteria(template);
        Assert.Equal(100, criteria.Sum(item => item.Weight));
        Assert.Equal(
            ["Gramatyka", "Słownictwo", "Naturalność", "Ton biznesowy"],
            criteria.Where(item => item.UseChosenLanguage).Select(item => item.Name));
        Assert.All(criteria.Where(item => item.UseChosenLanguage), item => Assert.Null(item.SkillId));
        Assert.Contains(criteria, item => item.Name == "Zgodność z faktami" && item.SkillId is null && !item.UseChosenLanguage);
        Assert.Empty(TaskTemplateCatalog.SkillIds(template));
    }

    [Fact]
    public void EveryTemplateHasACompleteRubric()
    {
        foreach (var template in TaskTemplateCatalog.All)
        {
            var criteria = TaskTemplateCatalog.Criteria(template);
            Assert.Equal(100, criteria.Sum(item => item.Weight));
            Assert.All(criteria, item => Assert.Equal(4, item.Levels.Length));
            Assert.All(template.ResponseFormat, format => Assert.Contains(format, SubmissionFormats));
        }
    }

    [Fact]
    public void CafeWorkbookMatchesTheGraderKey()
    {
        using var zip = new ZipArchive(new MemoryStream(TemplateDataFiles.CafeWorkbook()));
        var sheet = XDocument.Load(zip.GetEntry("xl/worksheets/sheet1.xml")!.Open());
        XNamespace ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
        var rows = sheet.Descendants(ns + "row").Skip(1).Select(row => row.Elements(ns + "c").ToArray()).ToList();
        Assert.Equal(56, rows.Count);

        int Revenue(string cafe, string from, string to) => rows
            .Where(cells => Text(cells[0]) is var date && string.CompareOrdinal(date, from) >= 0 && string.CompareOrdinal(date, to) <= 0)
            .Where(cells => Text(cells[1]) == cafe)
            .Sum(cells => int.Parse(Value(cells[3])) * int.Parse(Value(cells[4])));

        Assert.Equal(TemplateDataFiles.DworcowaWeek1, Revenue("Dworcowa", "2026-03-02", "2026-03-08"));
        Assert.Equal(TemplateDataFiles.DworcowaWeek2, Revenue("Dworcowa", "2026-03-09", "2026-03-15"));
        Assert.Equal(TemplateDataFiles.ParkowaWeek1, Revenue("Parkowa", "2026-03-02", "2026-03-08"));
        Assert.Equal(TemplateDataFiles.ParkowaWeek2, Revenue("Parkowa", "2026-03-09", "2026-03-15"));
        Assert.True(TemplateDataFiles.DworcowaWeek2 < TemplateDataFiles.DworcowaWeek1);
        Assert.True(TemplateDataFiles.ParkowaWeek2 > TemplateDataFiles.ParkowaWeek1);
    }

    [Fact]
    public void SurveyRequiresPandasSizedGroups()
    {
        var rows = TemplateDataFiles.SurveyRows();
        Assert.Equal(200, rows.Count);
        Assert.Equal(61, rows.Count(row => row is { Day: "piatek", Hour: "19", Answer: "tak" }));
        Assert.Equal(48, rows.Count(row => row is { Day: "czwartek", Hour: "17", Answer: "tak" }));
        var template = TaskTemplateCatalog.All.Single(item => TaskTemplateCatalog.SkillIds(item).Contains(TaskTemplateCatalog.Skill(82)));
        Assert.Contains("pandas", template.Instructions, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("ankieta.csv", template.Instructions, StringComparison.OrdinalIgnoreCase);
    }

    private static string Text(XElement cell) => cell.Descendants().First(item => item.Name.LocalName == "t").Value;

    private static string Value(XElement cell) => cell.Descendants().First(item => item.Name.LocalName == "v").Value;

    private static readonly string[] SubmissionFormats =
    [
        "pdf", "docx", "xlsx", "pptx", "png", "jpg", "zip", "txt",
        "py", "cs", "java", "js", "ts", "sql", "ipynb", "csv", "md", "json"
    ];
}
