import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/guards';

@Component({
  selector: 'app-email-confirm-page',
  imports: [RouterLink],
  styleUrl: './login.scss',
  template: `
    <section class="panel login-card">
      <header class="login-heading">
        <h1>Potwierdź logowanie</h1>
        <p>Kliknij, aby użyć jednorazowego linku z e-maila.</p>
      </header>
      @if (error()) {
        <p class="feedback feedback--error" role="alert">{{ error() }}</p>
      }
      @if (token) {
        <button type="button" class="btn btn--primary submit" (click)="confirm()" [disabled]="busy()">
          {{ busy() ? 'Potwierdzanie…' : 'Potwierdź i przejdź dalej' }}
        </button>
      }
      <a routerLink="/logowanie" class="back-link">Wróć do logowania</a>
    </section>
  `,
})
export class EmailConfirmPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly token = inject(ActivatedRoute).snapshot.fragment;
  protected readonly error = signal(this.token ? '' : 'Brakuje linku do logowania. Zamów nowy link.');
  protected readonly busy = signal(false);

  constructor() {
    if (this.token) {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    }
  }

  protected confirm(): void {
    if (!this.token) return;
    this.busy.set(true);
    this.error.set('');
    let destination: string;
    this.auth.confirmEmail(this.token).pipe(
      switchMap(({ returnUrl }) => {
        destination = safeReturnUrl(returnUrl);
        return this.auth.refreshUser();
      }),
      finalize(() => this.busy.set(false)),
    ).subscribe({
      next: (user) => {
        if (user) void this.router.navigateByUrl(destination);
        else this.error.set('Nie udało się odczytać sesji. Wróć do logowania.');
      },
      error: (error) => this.error.set(error.error?.message ?? 'Nie udało się potwierdzić linku.'),
    });
  }
}
