import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from '../models/api.models';

/** Polskie komunikaty dla kodów błędów z API_CONTRACT.md (sekcja 14). */
const MESSAGES: Record<string, string> = {
  VALIDATION_ERROR: 'Niepoprawne dane. Sprawdź formularz i spróbuj ponownie.',
  UNAUTHORIZED: 'Sesja wygasła. Zaloguj się ponownie.',
  FORBIDDEN: 'Brak uprawnień do wykonania tej operacji.',
  NOT_FOUND: 'Nie znaleziono żądanych danych.',
  APPLICATION_LIMIT_REACHED: 'Limit zgłoszeń dla tej oferty został osiągnięty.',
  ALREADY_APPLIED: 'Już zgłosiłeś się do tego zadania.',
  TASK_ALREADY_EXISTS: 'Ta oferta ma już przypisane zadanie.',
  SUBMISSION_ALREADY_EXISTS: 'Rozwiązanie zostało już wysłane.',
  EVALUATION_ALREADY_EXISTS: 'To rozwiązanie zostało już ocenione.',
  INVALID_APPLICATION_STATE: 'Ta operacja nie jest teraz dostępna.',
  PROFILE_TYPE_CONFLICT: 'To konto ma już profil innego typu.',
  DEMO_REQUIRES_LOGOUT: 'Wyloguj się, aby otworzyć konto demonstracyjne.',
  DEMO_RESET_BLOCKED: 'Nie udało się przywrócić danych demonstracyjnych.',
  TOO_MANY_REQUESTS: 'Za dużo prób. Spróbuj ponownie później.',
  FILE_TOO_LARGE: 'Plik jest zbyt duży.',
  UNSUPPORTED_FILE_TYPE: 'Ten format pliku nie jest dozwolony.',
};

/** Zamienia błąd HTTP na czytelny, polski komunikat dla użytkownika. */
export function toUserMessage(err: unknown, notFoundMessage?: string): string {
  if (err instanceof HttpErrorResponse) {
    if (err.status === 0) {
      return 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.';
    }
    if (err.status === 404 && notFoundMessage) {
      return notFoundMessage;
    }
    const body = err.error as Partial<ApiError> | null;
    if (body?.code && MESSAGES[body.code]) {
      return MESSAGES[body.code];
    }
    if (err.status >= 500) {
      return 'Wystąpił błąd serwera. Spróbuj ponownie za chwilę.';
    }
  }
  return 'Coś poszło nie tak. Spróbuj ponownie.';
}
