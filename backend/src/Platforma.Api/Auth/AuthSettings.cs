namespace Platforma.Api.Auth;

internal sealed class AuthSettings
{
    public AuthSettings(IConfiguration configuration, IWebHostEnvironment environment)
    {
        var section = configuration.GetSection("Auth");
        var origin = section["PublicOrigin"];
        if (string.IsNullOrWhiteSpace(origin) && environment.IsDevelopment())
        {
            origin = "http://localhost:4200";
        }

        if (!Uri.TryCreate(origin, UriKind.Absolute, out var address) ||
            address.AbsolutePath != "/" || address.Query.Length > 0 || address.Fragment.Length > 0 ||
            address.UserInfo.Length > 0 || (address.Scheme != "https" &&
                !(environment.IsDevelopment() && address.Scheme == "http" && address.IsLoopback)))
        {
            throw new InvalidOperationException("Set Auth:PublicOrigin to the public frontend origin (HTTPS in production).");
        }

        PublicOrigin = address.GetLeftPart(UriPartial.Authority);
        Secure = address.Scheme == "https";
        Google = ReadProvider(section.GetSection("Google"), "google", "https://accounts.google.com");
        var tenant = section["Microsoft:Tenant"];
        Microsoft = ReadProvider(section.GetSection("Microsoft"), "microsoft",
            $"https://login.microsoftonline.com/{(string.IsNullOrWhiteSpace(tenant) ? "common" : Uri.EscapeDataString(tenant))}/v2.0");

        Smtp = section.GetSection("Smtp");
        PickupDirectory = environment.IsDevelopment() && string.IsNullOrWhiteSpace(Smtp["Host"])
            ? section["DevMailbox"] ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "platforma", "mail")
            : null;
    }

    public string PublicOrigin { get; }
    public bool Secure { get; }
    public ProviderSettings Google { get; }
    public ProviderSettings Microsoft { get; }
    public IConfigurationSection Smtp { get; }
    public string? PickupDirectory { get; }
    public bool EmailEnabled => !string.IsNullOrWhiteSpace(PickupDirectory) ||
        (!string.IsNullOrWhiteSpace(Smtp["Host"]) && !string.IsNullOrWhiteSpace(Smtp["From"]));
    public string SessionCookie => Secure ? "__Host-platforma.session" : "platforma.session";
    public string BrowserCookie => Secure ? "__Host-platforma.login" : "platforma.login";
    public CookieOptions Cookie(DateTime? expires = null) =>
        new() { HttpOnly = true, Secure = Secure, SameSite = SameSiteMode.Lax, Path = "/", Expires = expires };

    public ProviderSettings? Provider(string name) => name switch
    {
        "google" => Google,
        "microsoft" => Microsoft,
        _ => null
    };

    private static ProviderSettings ReadProvider(IConfigurationSection section, string name, string authority) =>
        new(name, authority, section["ClientId"], section["ClientSecret"]);
}

internal sealed record ProviderSettings(string Name, string Authority, string? ClientId, string? ClientSecret)
{
    public bool Enabled => !string.IsNullOrWhiteSpace(ClientId) && !string.IsNullOrWhiteSpace(ClientSecret);
    public string CallbackPath => $"/api/auth/callback/{Name}";
}
