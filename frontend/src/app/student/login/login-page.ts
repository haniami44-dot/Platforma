import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthMethods, AuthService, ExternalProvider } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/guards';

@Component({
  selector: 'app-login-page',
  imports: [FormsModule, RouterLink],
  styleUrl: './login.scss',
  template: `
    <section class="panel login-card">
      <header class="login-heading">
        <h1>{{ heading() }}</h1>
        @if (externalSignup()) {
          <p>Potwierdź swój adres e-mail, aby dokończyć tworzenie konta.</p>
        } @else if (linking()) {
          <p>Po połączeniu zalogujesz się też przez {{ providerName(methods()?.external?.provider) }}.</p>
        } @else if (managing()) {
          <p>Wybierz dodatkowy sposób dostępu do swojego konta.</p>
        } @else {
          <p>Wybierz, jak chcesz zalogować się do Platformy.</p>
        }
      </header>

      @if (errorMessage()) {
        <p class="feedback feedback--error" role="alert">{{ errorMessage() }}</p>
      }

      @if (auth.useMock) {
        <button type="button" class="provider" [disabled]="busy()" (click)="loginMock()">
          <img src="/branding/microsoft.svg" alt="" width="22" height="22" />
          <span>Zaloguj przez Microsoft</span>
        </button>
        <p class="help">Tryb testowy. Logowanie jest symulowane.</p>
      } @else if (methods(); as available) {
        @if (linking()) {
          <button type="button" class="btn btn--primary submit" [disabled]="busy()" (click)="confirmLink()">
            Połącz konto {{ providerName(available.external?.provider) }}
          </button>
          <a class="back-link" routerLink="/logowanie" [queryParams]="{ manage: true }">Wróć do metod logowania</a>
        } @else {
          @if (!externalSignup()) {
            <div class="providers">
              @for (provider of providers; track provider.id) {
                <button type="button" class="provider" (click)="start(provider.id)"
                  [disabled]="!available[provider.id] || available.linked.includes(provider.id) || busy()">
                  @if (provider.id === 'google') {
                    <span class="google-icon" aria-hidden="true"></span>
                  } @else {
                    <img src="/branding/microsoft.svg" alt="" width="22" height="22" />
                  }
                  <span>{{ managing() ? 'Połącz konto ' : 'Zaloguj przez ' }}{{ provider.name }}</span>
                  @if (available.linked.includes(provider.id)) {
                    <span class="provider-note">Połączono</span>
                  } @else if (!available[provider.id]) {
                    <span class="provider-note">Nieaktywne</span>
                  }
                </button>
              }
            </div>
            @if (!managing() || !available.emailVerified) {
              <div class="divider"><span>{{ managing() ? 'e-mail' : 'lub' }}</span></div>
            }
          }
          @if (managing() && available.emailVerified) {
            <p class="feedback" role="status">Możesz też logować się linkiem wysłanym na {{ available.accountEmail }}.</p>
          } @else if (available.email) {
            <form (ngSubmit)="sendEmail()" #form="ngForm" class="email-form">
              <label for="login-email">Adres e-mail</label>
              <input id="login-email" type="email" name="email" required email maxlength="254"
                autocomplete="email" placeholder="twoj@email.pl" [(ngModel)]="email" [readonly]="managing()" />
              <button class="btn btn--primary submit" type="submit" [disabled]="form.invalid || busy()">
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" width="21" height="21">
                  <rect x="3" y="5" width="18" height="14" rx="3" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
                {{ busy() ? 'Wysyłanie…' : 'Wyślij link na e-mail' }}
              </button>
            </form>
            @if (sent()) {
              <p class="feedback" role="status">
                Otwórz link w tej samej przeglądarce. Jest ważny przez 15 minut.
              </p>
            }
            @if (available.developmentMailbox) {
              <p class="help">Lokalnie wiadomość pojawia się w folderze <code>~/.local/share/platforma/mail</code>.</p>
            }
          } @else {
            <p class="help">Logowanie e-mailem jest chwilowo niedostępne.</p>
          }
        }
      } @else if (!errorMessage()) {
        <p class="help" role="status">Ładowanie metod logowania…</p>
      }
    </section>
  `,
})
export class LoginPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly returnUrl = input<string>();
  readonly manage = input<string>();
  readonly step = input<string>();
  readonly error = input<string>();

  protected readonly providers: { id: ExternalProvider; name: string }[] = [
    { id: 'google', name: 'Google' }, { id: 'microsoft', name: 'Microsoft' },
  ];
  protected readonly methods = signal<AuthMethods | null>(null);
  protected readonly errorMessage = signal('');
  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly linking = computed(() => this.step() === 'link' && this.methods()?.external?.canLink === true);
  protected readonly externalSignup = computed(() => this.step() === 'email' && this.methods()?.external?.needsEmail === true);
  protected readonly managing = computed(() => this.manage() === 'true' && this.auth.isLoggedIn());
  protected readonly heading = computed(() => this.linking() ? 'Połącz konto' :
    this.externalSignup() ? 'Potwierdź e-mail' : this.managing() ? 'Metody logowania' : 'Zaloguj się');
  protected email = '';

  ngOnInit(): void {
    this.auth.ensureUser().subscribe((user) => {
      if (user && !this.manage() && !this.step() && !this.error()) {
        void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
      } else if (!this.auth.useMock) {
        this.loadMethods();
      }
    });
  }

  private loadMethods(): void {
    this.auth.methods().subscribe({
      next: (methods) => {
        this.methods.set(methods);
        this.email = this.externalSignup() ? methods.external?.email ?? '' :
          this.managing() ? methods.accountEmail ?? '' : '';
        const error = this.error();
        if (error === 'linked') {
          this.errorMessage.set('Ta metoda jest już połączona z innym kontem.');
        } else if (error === 'unavailable') {
          this.errorMessage.set('Ta metoda logowania nie jest jeszcze dostępna.');
        } else if (error || (this.step() === 'email' && !this.externalSignup()) || (this.step() === 'link' && !this.linking())) {
          this.errorMessage.set('Sesja logowania wygasła lub została przerwana. Spróbuj ponownie.');
        }
      },
      error: () => this.errorMessage.set('Nie udało się połączyć z serwerem logowania. Odśwież stronę.'),
    });
  }

  protected providerName(provider?: ExternalProvider): string {
    return this.providers.find(({ id }) => id === provider)?.name ?? '';
  }

  protected loginMock(): void {
    this.busy.set(true);
    this.auth.loginMock().pipe(finalize(() => this.busy.set(false))).subscribe((user) => {
      if (user) void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    });
  }

  protected start(provider: ExternalProvider): void {
    const link = this.auth.isLoggedIn();
    this.auth.startExternal(provider, link ? '/logowanie?manage=true' : safeReturnUrl(this.returnUrl()), link);
  }

  protected sendEmail(): void {
    this.busy.set(true);
    this.sent.set(false);
    this.errorMessage.set('');
    const mode = this.externalSignup() ? 'external' : this.managing() ? 'verify' : 'login';
    const returnUrl = this.managing() ? '/logowanie?manage=true' : safeReturnUrl(this.returnUrl());
    this.auth.requestEmail(this.email.trim(), returnUrl, mode).pipe(
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: () => this.sent.set(true),
      error: (error) => this.errorMessage.set(error.error?.message ?? 'Nie udało się zamówić linku. Spróbuj ponownie.'),
    });
  }

  protected confirmLink(): void {
    this.busy.set(true);
    this.errorMessage.set('');
    this.auth.confirmExternalLink().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => window.location.assign('/logowanie?manage=true'),
      error: (error) => this.errorMessage.set(error.error?.message ?? 'Nie udało się połączyć kont. Spróbuj ponownie.'),
    });
  }
}
