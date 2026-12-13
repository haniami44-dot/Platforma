using Microsoft.EntityFrameworkCore;
using Platforma.Api.Data;

namespace Platforma.Api.Auth;

internal sealed class ExternalLogin
{
    public string Provider { get; init; } = "";
    public string Issuer { get; init; } = "";
    public string Subject { get; init; } = "";
    public Guid UserId { get; init; }
}

internal sealed class LoginSession
{
    public string TokenHash { get; init; } = "";
    public Guid UserId { get; init; }
    public DateTime ExpiresAt { get; init; }
}

internal sealed class EmailLoginLink
{
    public string TokenHash { get; init; } = "";
    public string BrowserHash { get; init; } = "";
    public string Email { get; init; } = "";
    public string ReturnUrl { get; init; } = "";
    public Guid? UserId { get; init; }
    public string? ExternalAttempt { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime ExpiresAt { get; init; }
    public DateTime? UsedAt { get; set; }
}

internal static class AuthModelConfiguration
{
    public static void Configure(ModelBuilder model)
    {
        var external = model.Entity<ExternalLogin>();
        external.ToTable("external_logins");
        external.HasKey(item => new { item.Provider, item.Issuer, item.Subject });
        external.HasOne<UserAccount>().WithMany().HasForeignKey(item => item.UserId);
        external.HasIndex(item => new { item.UserId, item.Provider }).IsUnique();

        var session = model.Entity<LoginSession>();
        session.ToTable("login_sessions");
        session.HasKey(item => item.TokenHash);
        session.HasOne<UserAccount>().WithMany().HasForeignKey(item => item.UserId);
        session.HasIndex(item => item.ExpiresAt);

        var link = model.Entity<EmailLoginLink>();
        link.ToTable("email_login_links");
        link.HasKey(item => item.TokenHash);
        link.HasOne<UserAccount>().WithMany().HasForeignKey(item => item.UserId);
        link.HasIndex(item => new { item.Email, item.CreatedAt });
        link.HasIndex(item => item.ExpiresAt);
    }
}
