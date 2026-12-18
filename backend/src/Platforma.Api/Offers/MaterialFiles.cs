namespace Platforma.Api.Offers;

internal static class MaterialFiles
{
    internal static readonly string[] Extensions = ["csv", "xlsx", "pdf", "png", "jpg"];

    public static string? ContentType(string fileName, byte[] bytes)
    {
        var extension = Path.GetExtension(fileName).TrimStart('.').ToLowerInvariant();
        if (extension == "jpeg")
        {
            extension = "jpg";
        }

        if (!Extensions.Contains(extension) || bytes.Length == 0)
        {
            return null;
        }

        var matches = extension switch
        {
            "pdf" => bytes.Length > 4 && bytes[0] == (byte)'%' && bytes[1] == (byte)'P' && bytes[2] == (byte)'D' && bytes[3] == (byte)'F',
            "png" => bytes.Length > 8 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47,
            "jpg" => bytes.Length > 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF,
            "xlsx" => bytes.Length > 4 && bytes[0] == (byte)'P' && bytes[1] == (byte)'K',
            "csv" => bytes.Take(8192).All(item => item is not 0),
            _ => false
        };
        return matches
            ? extension switch
            {
                "pdf" => "application/pdf",
                "png" => "image/png",
                "jpg" => "image/jpeg",
                "xlsx" => "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "csv" => "text/csv",
                _ => null
            }
            : null;
    }

    public static string SafeName(string fileName)
    {
        var name = Path.GetFileName(fileName.Replace('\\', '/')).Trim();
        if (name.Length > 180)
        {
            name = name[^180..];
        }

        return string.IsNullOrWhiteSpace(name) ? "material" : name;
    }
}
