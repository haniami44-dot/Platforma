using System.IO.Compression;
using System.Text;
using Platforma.Api.Offers;
using Platforma.Api.Users;

namespace Platforma.Api.Applications;

internal static class SubmissionFiles
{
    internal const long MaxRequestBytes = 32 * 1024 * 1024;

    /// <summary>Dozwolone rozszerzenia. Bez plików wykonywalnych. Limity: 3 pliki i 10 MB na plik.</summary>
    internal static readonly string[] AllowedFormats =
    [
        "pdf", "docx", "xlsx", "pptx", "png", "jpg", "zip", "txt",
        "py", "cs", "java", "js", "ts", "sql", "ipynb", "csv", "md", "json"
    ];

    private static readonly HashSet<string> BlockedExtensions = new(StringComparer.Ordinal)
    {
        "exe", "dll", "bat", "cmd", "com", "scr", "msi", "ps1", "sh", "jar", "bin", "app", "dmg", "apk"
    };

    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.Ordinal)
    {
        ["pdf"] = "application/pdf",
        ["docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        ["xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        ["pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        ["png"] = "image/png",
        ["jpg"] = "image/jpeg",
        ["zip"] = "application/zip",
        ["txt"] = "text/plain",
        ["py"] = "text/plain",
        ["cs"] = "text/plain",
        ["java"] = "text/plain",
        ["js"] = "text/plain",
        ["ts"] = "text/plain",
        ["sql"] = "text/plain",
        ["csv"] = "text/plain",
        ["md"] = "text/plain",
        ["json"] = "application/json",
        ["ipynb"] = "application/json"
    };

    public static async Task<(IResult? Error, List<Attachment> Attachments)> Read(
        IFormFileCollection files, RecruitmentTask task, Guid submissionId, CancellationToken cancellationToken)
    {
        var attachments = new List<Attachment>();
        foreach (var file in files)
        {
            var name = Path.GetFileName(file.FileName.Replace('\\', '/'));
            if (string.IsNullOrWhiteSpace(name) || name.Length > 255 || name.Any(char.IsControl))
            {
                return (OfferErrors.Validation(new() { ["files"] = ["Nieprawidłowa nazwa pliku."] }), []);
            }

            if (file.Length > task.MaxFileSizeBytes)
            {
                return (FileError(413, "FILE_TOO_LARGE", "Plik przekracza limit rozmiaru.", name), []);
            }

            var format = Path.GetExtension(name).TrimStart('.').ToLowerInvariant();
            if (BlockedExtensions.Contains(format) ||
                !task.ResponseFormat.Contains(format) || !ContentTypes.TryGetValue(format, out var mediaType) ||
                !MatchesDeclaredType(file.ContentType, mediaType))
            {
                return (Unsupported(name), []);
            }

            var bytes = new byte[(int)file.Length];
            await using var stream = file.OpenReadStream();
            await stream.ReadExactlyAsync(bytes, cancellationToken);
            if (!MatchesContent(format, bytes))
            {
                return (Unsupported(name), []);
            }

            var id = Guid.NewGuid();
            attachments.Add(new Attachment
            {
                AttachmentId = id, SubmissionId = submissionId, FileName = name, ContentType = mediaType,
                FileSizeBytes = bytes.Length, UploadedAt = DateTime.UtcNow,
                Content = new AttachmentContent { AttachmentId = id, Bytes = bytes }
            });
        }

        return (null, attachments);
    }

    private static IResult Unsupported(string name) =>
        FileError(415, "UNSUPPORTED_FILE_TYPE", "Niedozwolony format pliku.", name);

    private static IResult FileError(int status, string code, string message, string fileName) =>
        Results.Json(new ApiError(code, message, new { fileName }), statusCode: status);

    private static bool MatchesDeclaredType(string declaredType, string expectedType)
    {
        var type = declaredType.Split(';', 2)[0].Trim();
        if (type.Length == 0 || type.Equals("application/octet-stream", StringComparison.OrdinalIgnoreCase) ||
            type.Equals(expectedType, StringComparison.OrdinalIgnoreCase) ||
            (expectedType == "application/zip" && type.Equals("application/x-zip-compressed", StringComparison.OrdinalIgnoreCase)))
        {
            return true;
        }

        var textLike = expectedType is "text/plain" or "application/json";
        return textLike && (type.StartsWith("text/", StringComparison.OrdinalIgnoreCase) ||
            type.Equals("application/json", StringComparison.OrdinalIgnoreCase) ||
            type.Equals("application/javascript", StringComparison.OrdinalIgnoreCase));
    }

    private static bool MatchesContent(string format, byte[] bytes)
    {
        if (bytes.Length == 0)
        {
            return false;
        }

        ReadOnlySpan<byte> content = bytes;
        return format switch
        {
            "pdf" => content.StartsWith("%PDF-"u8),
            "png" => content.StartsWith(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }),
            "jpg" => content.StartsWith(new byte[] { 255, 216, 255 }),
            "txt" => IsText(bytes),
            "docx" => IsZip(bytes, "word/document.xml"),
            "xlsx" => IsZip(bytes, "xl/workbook.xml"),
            "pptx" => IsZip(bytes, "ppt/presentation.xml"),
            "zip" => IsZip(bytes, requiredEntry: null),
            "py" or "cs" or "java" or "js" or "ts" or "sql" or "csv" or "md" or "json" or "ipynb" => IsText(bytes),
            _ => false
        };
    }

    private static bool IsText(byte[] bytes)
    {
        try
        {
            return new UTF8Encoding(encoderShouldEmitUTF8Identifier: false, throwOnInvalidBytes: true)
                .GetString(bytes).All(character => !char.IsControl(character) || character is '\t' or '\n' or '\r');
        }
        catch (DecoderFallbackException)
        {
            return false;
        }
    }

    private static bool IsZip(byte[] bytes, string? requiredEntry)
    {
        try
        {
            using var stream = new MemoryStream(bytes, writable: false);
            using var archive = new ZipArchive(stream, ZipArchiveMode.Read);
            var entries = archive.Entries;
            return requiredEntry is null ||
                (archive.GetEntry("[Content_Types].xml") != null && archive.GetEntry(requiredEntry) != null);
        }
        catch (InvalidDataException)
        {
            return false;
        }
    }
}
