import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UsersService } from '../api/users.service';
import { UserDto } from '../models/api.models';

const TOKEN_KEY = 'auth.token';
/** Tryb testowy: stały token zamiast prawdziwego tokena Microsoft. */
const MOCK_TOKEN = 'mock-microsoft-token';

/**
 * Stan logowania. Teraz: logowanie symulowane (tylko przy environment.useMockApi).
 * Docelowo login()/logout() zostaną podmienione na MSAL (Microsoft), a token będzie
 * pochodził z MSAL - reszta aplikacji (guardy, interceptor, strony) się nie zmieni.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly users = inject(UsersService);

  readonly token = signal<string | null>(sessionStorage.getItem(TOKEN_KEY));
  readonly user = signal<UserDto | null>(null);
  readonly isLoggedIn = computed(() => this.token() !== null);
  /** Czy da się zalogować w tej konfiguracji (na razie tylko tryb mock). */
  readonly canLogin = environment.useMockApi;

  /** Symuluje logowanie Microsoft i pobiera konto (backend tworzy je przy pierwszym GET /users/me). */
  login(): Observable<UserDto | null> {
    sessionStorage.setItem(TOKEN_KEY, MOCK_TOKEN);
    this.token.set(MOCK_TOKEN);
    return this.refreshUser();
  }

  logout(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    this.token.set(null);
    this.user.set(null);
  }

  /** Zwraca zapamiętanego użytkownika albo pobiera go z API (null = niezalogowany). */
  ensureUser(): Observable<UserDto | null> {
    if (!this.isLoggedIn()) return of(null);
    const cached = this.user();
    return cached ? of(cached) : this.refreshUser();
  }

  /** Ponowne pobranie użytkownika, np. po uzupełnieniu profilu. */
  refreshUser(): Observable<UserDto | null> {
    return this.users.me().pipe(
      tap((user) => this.user.set(user)),
      map((user): UserDto | null => user),
      catchError(() => {
        this.logout(); // 401 lub błąd: traktujemy sesję jako nieważną
        return of(null);
      }),
    );
  }
}
