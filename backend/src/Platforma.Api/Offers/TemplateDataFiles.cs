using System.Globalization;
using System.Security;
using System.IO.Compression;
using System.Text;
using System.Xml;

namespace Platforma.Api.Offers;

/// <summary>
/// Pliki wejściowe dwóch szablonów. Liczby są stałe, żeby klucz oceny nie zależał od ręcznego liczenia.
/// </summary>
internal static class TemplateDataFiles
{
    public const int DworcowaWeek1 = 1176;
    public const int DworcowaWeek2 = 672;
    public const int ParkowaWeek1 = 882;
    public const int ParkowaWeek2 = 1008;

    public static IReadOnlyList<SurveyRow> SurveyRows()
    {
        (string Day, string Hour, string Answer, int Count)[] groups =
        [
            ("czwartek", "17", "tak", 48),
            ("czwartek", "19", "tak", 22),
            ("piatek", "17", "tak", 15),
            ("piatek", "19", "tak", 61),
            ("czwartek", "17", "nie", 20),
            ("czwartek", "19", "nie", 12),
            ("piatek", "17", "nie", 14),
            ("piatek", "19", "nie", 8)
        ];
        var rows = new List<SurveyRow>();
        foreach (var group in groups)
        {
            for (var index = 0; index < group.Count; index++)
            {
                rows.Add(new SurveyRow(group.Day, group.Hour, group.Answer));
            }
        }

        return rows;
    }

    public static string SurveyCsv()
    {
        var builder = new StringBuilder("dzien,godzina,odpowiedz\n");
        foreach (var row in SurveyRows())
        {
            builder.Append(row.Day).Append(',').Append(row.Hour).Append(',').Append(row.Answer).Append('\n');
        }

        return builder.ToString();
    }

    public static byte[] CafeWorkbook()
    {
        var rows = new List<string[]> { new[] { "data", "kawiarnia", "produkt", "sztuki", "cena" } };
        AddWeek(rows, new DateOnly(2026, 3, 2), dworcowaCoffee: 10, dworcowaBun: 8, parkowaCoffee: 8, parkowaBun: 5);
        AddWeek(rows, new DateOnly(2026, 3, 9), dworcowaCoffee: 6, dworcowaBun: 4, parkowaCoffee: 9, parkowaBun: 6);
        return Xlsx(rows);
    }

    private static void AddWeek(
        List<string[]> rows, DateOnly start, int dworcowaCoffee, int dworcowaBun, int parkowaCoffee, int parkowaBun)
    {
        for (var day = 0; day < 7; day++)
        {
            var date = start.AddDays(day).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            rows.Add(new[] { date, "Dworcowa", "kawa", dworcowaCoffee.ToString(CultureInfo.InvariantCulture), "12" });
            rows.Add(new[] { date, "Dworcowa", "drożdżówka", dworcowaBun.ToString(CultureInfo.InvariantCulture), "6" });
            rows.Add(new[] { date, "Parkowa", "kawa", parkowaCoffee.ToString(CultureInfo.InvariantCulture), "12" });
            rows.Add(new[] { date, "Parkowa", "drożdżówka", parkowaBun.ToString(CultureInfo.InvariantCulture), "6" });
        }
    }

    private static byte[] Xlsx(IReadOnlyList<string[]> rows)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            Write(zip, "[Content_Types].xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                </Types>
                """);
            Write(zip, "_rels/.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                </Relationships>
                """);
            Write(zip, "xl/workbook.xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                  <sheets><sheet name="Sprzedaż" sheetId="1" r:id="rId1"/></sheets>
                </workbook>
                """);
            Write(zip, "xl/_rels/workbook.xml.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                </Relationships>
                """);
            Write(zip, "xl/worksheets/sheet1.xml", Sheet(rows));
        }

        return output.ToArray();
    }

    private static string Sheet(IReadOnlyList<string[]> rows)
    {
        var builder = new StringBuilder();
        builder.Append("""
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>
            """);
        for (var rowIndex = 0; rowIndex < rows.Count; rowIndex++)
        {
            builder.Append("<row r=\"").Append(rowIndex + 1).Append("\">");
            for (var column = 0; column < rows[rowIndex].Length; column++)
            {
                var reference = $"{(char)('A' + column)}{rowIndex + 1}";
                var value = rows[rowIndex][column];
                builder.Append("<c r=\"").Append(reference).Append('"');
                if (rowIndex > 0 && column >= 3)
                {
                    builder.Append("><v>").Append(value).Append("</v></c>");
                }
                else
                {
                    builder.Append(" t=\"inlineStr\"><is><t>").Append(XmlEscape(value)).Append("</t></is></c>");
                }
            }

            builder.Append("</row>");
        }

        builder.Append("</sheetData></worksheet>");
        return builder.ToString();
    }

    private static void Write(ZipArchive zip, string path, string contents)
    {
        var entry = zip.CreateEntry(path, CompressionLevel.Fastest);
        using var stream = entry.Open();
        using var writer = new StreamWriter(stream, new UTF8Encoding(encoderShouldEmitUTF8Identifier: false));
        writer.Write(contents);
    }

    private static string XmlEscape(string value) => SecurityElement.Escape(value) ?? "";
}

internal readonly record struct SurveyRow(string Day, string Hour, string Answer);
