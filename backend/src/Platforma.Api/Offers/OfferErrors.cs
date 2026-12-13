using Platforma.Api.Users;

namespace Platforma.Api.Offers;

internal static class OfferErrors
{
    public static IResult NotFound() => Results.NotFound(new ApiError("NOT_FOUND", "Nie znaleziono zasobu."));

    public static IResult Forbidden() => Results.Json(
        new ApiError("FORBIDDEN", "Nie masz uprawnień do tej operacji."), statusCode: StatusCodes.Status403Forbidden);

    public static IResult InvalidState(string message) =>
        Results.Conflict(new ApiError("INVALID_APPLICATION_STATE", message));

    public static IResult Validation(Dictionary<string, string[]> errors) =>
        Results.BadRequest(new ApiError("VALIDATION_ERROR", "Niepoprawne dane.", errors));

    public static void Require(Dictionary<string, string[]> errors, string field, string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            errors[field] = ["To pole jest wymagane."];
        }
    }

    public static int PageSize(int? size) => Math.Clamp(size ?? 20, 1, 100);

    public static Dictionary<string, string[]> ValidatePage(int? page, int? pageSize)
    {
        var errors = new Dictionary<string, string[]>();
        if (page is < 1)
        {
            errors["page"] = ["Numer strony musi być dodatni."];
        }

        if (pageSize is < 1)
        {
            errors["pageSize"] = ["Rozmiar strony musi być dodatni."];
        }

        return errors;
    }
}
