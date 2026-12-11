import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/guards';

/**
 * Logowanie Microsoft. Na razie symulowane (tryb mock) - docelowo przycisk uruchomi MSAL.
 * Po zalogowaniu wracamy pod adres z parametru `returnUrl` (np. do wybranego zadania).
 */
@Component({
  selector: 'app-login-page',
  template: `
    <section class="panel box">
      <h1>Zaloguj się</h1>
      <p>Logowanie odbywa się przez konto Microsoft. Nie przechowujemy Twojego hasła.</p>

      @if (auth.canLogin) {
        <button type="button" class="btn btn--primary" [disabled]="busy()" (click)="login()">
          {{ busy() ? 'Logowanie…' : 'Zaloguj przez Microsoft' }}
        </button>
        <p class="hint">Tryb testowy: logowanie jest symulowane, bez prawdziwego konta Microsoft.</p>
      } @else {
        <p class="error" role="alert">Logowanie Microsoft nie zostało jeszcze skonfigurowane.</p>
      }
    </section>
  `,
  styles: `
    .box { max-width: 460px; margin: 32px auto; text-align: center; }
    h1 { margin: 0 0 8px; font-size: 24px; }
    p { margin: 0 0 18px; }
    .hint { margin: 16px 0 0; color: var(--muted); font-size: 12px; }
    .error { color: #9b1c1c; }
  `,
})
export class LoginPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  /** Query param `returnUrl` (withComponentInputBinding). */
  readonly returnUrl = input<string>();
  protected readonly busy = signal(false);

  ngOnInit(): void {
    if (this.auth.isLoggedIn()) void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
  }

  protected login(): void {
    this.busy.set(true);
    this.auth.login().subscribe(() => {
      this.busy.set(false);
      void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
    });
  }
}
