using System.Net;
using System.Net.Mail;

namespace Platforma.Api.Auth;

internal sealed class LoginEmailSender(AuthSettings settings)
{
    public async Task Send(string destination, string link, CancellationToken cancellationToken)
    {
        if (settings.PickupDirectory is { Length: > 0 } directory)
        {
            if (OperatingSystem.IsWindows())
            {
                Directory.CreateDirectory(directory);
            }
            else
            {
                Directory.CreateDirectory(directory, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
            }

            using var pickup = new SmtpClient
            {
                DeliveryMethod = SmtpDeliveryMethod.SpecifiedPickupDirectory,
                PickupDirectoryLocation = Path.GetFullPath(directory)
            };
            using var localMessage = Message("platforma@localhost", destination, link);
            await pickup.SendMailAsync(localMessage, cancellationToken);
            return;
        }

        using var smtp = new SmtpClient(settings.Smtp["Host"]!, settings.Smtp.GetValue("Port", 587))
        {
            EnableSsl = true
        };
        if (settings.Smtp["Username"] is { Length: > 0 } username)
        {
            smtp.Credentials = new NetworkCredential(username, settings.Smtp["Password"]);
        }

        using var message = Message(settings.Smtp["From"]!, destination, link);
        await smtp.SendMailAsync(message, cancellationToken);
    }

    private static MailMessage Message(string from, string to, string link) => new(from, to,
        "Platforma — link do logowania", $"""
        Otwórz ten link w przeglądarce, w której zamówiono wiadomość:

        {link}

        Link jest jednorazowy i ważny przez 15 minut.
        """);
}
