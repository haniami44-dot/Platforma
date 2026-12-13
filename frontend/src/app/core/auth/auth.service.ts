import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, finalize, of, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UsersService } from '../api/users.service';
import { UserDto } from '../models/api.models';

export type ExternalProvider = 'google' | 'microsoft';

export interface AuthMethods {
  google: boolean;
  microsoft: boolean;
  email: boolean;
  developmentMailbox: boolean;
  linked: ExternalProvider[];
  accountEmail: string | null;
  emailVerified: boolean;
  external: { provider: ExternalProvider; needsEmail: boolean; canLink: boolean; email: string | null } | null;
}

const MOCK_TOKEN_KEY = 'auth.mockToken';
const MOCK_TOKEN = 'mock-microsoft-token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly users = inject(UsersService);
  private readonly base = `${environment.apiUrl}/auth`;
  private inFlight: Observable<UserDto | null> | undefined;
  private loaded = false;

  readonly useMock = environment.useMockApi;
  readonly user = signal<UserDto | null>(null);
  readonly isLoggedIn = computed(() => this.user() !== null);

  mockToken(): string | null {
    return this.useMock ? sessionStorage.getItem(MOCK_TOKEN_KEY) : null;
  }

  loginMock(): Observable<UserDto | null> {
    sessionStorage.setItem(MOCK_TOKEN_KEY, MOCK_TOKEN);
    return this.refreshUser();
  }

  methods(): Observable<AuthMethods> {
    return this.http.get<AuthMethods>(`${this.base}/methods`);
  }

  startExternal(provider: ExternalProvider, returnUrl: string, link: boolean): void {
    const params = new URLSearchParams({ returnUrl });
    if (link) params.set('link', 'true');
    window.location.assign(`${this.base}/external/${provider}/start?${params}`);
  }

  requestEmail(email: string, returnUrl: string, mode: 'login' | 'external' | 'verify'): Observable<void> {
    return this.http.post<void>(`${this.base}/email/request`, { email, returnUrl, mode });
  }

  confirmEmail(token: string): Observable<{ returnUrl: string }> {
    return this.http.post<{ returnUrl: string }>(`${this.base}/email/confirm`, { token });
  }

  confirmExternalLink(): Observable<{ returnUrl: string }> {
    return this.http.post<{ returnUrl: string }>(`${this.base}/external/link`, {});
  }

  logout(): Observable<void> {
    if (this.useMock) {
      sessionStorage.removeItem(MOCK_TOKEN_KEY);
      this.clearUser();
      return of(undefined);
    }

    return this.http.post<void>(`${this.base}/logout`, {}).pipe(
      catchError((error: HttpErrorResponse) => error.status === 401 ? of(undefined) : throwError(() => error)),
      tap(() => this.clearUser()),
    );
  }

  ensureUser(): Observable<UserDto | null> {
    return this.loaded ? of(this.user()) : this.refreshUser();
  }

  refreshUser(): Observable<UserDto | null> {
    if (this.useMock && !this.mockToken()) {
      this.clearUser();
      return of(null);
    }

    return (this.inFlight ??= this.users.me().pipe(
      tap((user) => {
        this.user.set(user);
        this.loaded = true;
      }),
      catchError((error: HttpErrorResponse) => {
        if (error.status === 401) this.clearUser();
        return of(null);
      }),
      finalize(() => { this.inFlight = undefined; }),
      shareReplay(1),
    ));
  }

  private clearUser(): void {
    this.user.set(null);
    this.loaded = true;
  }
}
