import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

/** Nagłówek wg ekran_startowy.png. Panel pracodawcy pojawi się w późniejszym etapie. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="header">
      <a class="logo" routerLink="/oferty" aria-label="Strona główna">LOGO</a>
      <nav class="nav" aria-label="Główna nawigacja">
        <a routerLink="/oferty" routerLinkActive="active">Oferty</a>
        @if (auth.user(); as user) {
          @if (user.profileType === 'Employer') {
            <a routerLink="/panel" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Moje oferty</a>
            <a routerLink="/panel/zgloszenia" routerLinkActive="active">Zgłoszenia</a>
            <a routerLink="/panel/profil" routerLinkActive="active">Profil firmy</a>
          } @else {
            <a routerLink="/aplikacje" routerLinkActive="active">Moje rekrutacje</a>
          }
        }
        @if (auth.isLoggedIn()) {
          <a routerLink="/logowanie" [queryParams]="{ manage: true }">Metody logowania</a>
        }
      </nav>
      <div class="actions">
        @if (!auth.isLoggedIn()) {
          <a class="btn btn--outline" routerLink="/panel">Dla pracodawcy</a>
        }
        @if (auth.user(); as user) {
          <a class="user" [routerLink]="user.profileType === 'Employer' ? '/panel/profil' : '/profil'"
            title="{{ user.profileType === 'Employer' ? 'Profil firmy' : 'Mój profil' }} ({{ user.email }})">{{ (user.firstName + ' ' + user.lastName).trim() || user.email }}</a>
          <button type="button" class="btn btn--primary" (click)="logout()" [disabled]="loggingOut()">Wyloguj</button>
        } @else {
          <a class="btn btn--primary" routerLink="/logowanie" [queryParams]="{ returnUrl: router.url }">Zaloguj się</a>
        }
      </div>
    </header>
    @if (logoutFailed()) {
      <p class="logout-error" role="alert">Nie udało się wylogować. Spróbuj ponownie.</p>
    }
  `,
  styles: `
    .header {
      display: flex;
      align-items: center;
      gap: 32px;
      max-width: 1100px;
      margin: 0 auto;
      padding: 16px 24px;
    }
    .logo {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: var(--blue);
      color: #fff;
      font-size: 11px;
      font-weight: 700;
      text-decoration: none;
    }
    .nav {
      display: flex;
      gap: 28px;
      flex: 1;
    }
    .nav a {
      color: var(--text);
      text-decoration: none;
      font-size: 14px;
      padding: 4px 0;
      border-bottom: 2px solid transparent;
    }
    .nav a.active {
      border-bottom-color: var(--blue);
      font-weight: 600;
    }
    .actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .user { font-size: 13px; font-weight: 600; color: var(--text); text-decoration: none; }
    .logout-error { color: #9b1c1c; max-width: 1052px; margin: 0 auto; padding: 0 24px; }
    .user:hover { text-decoration: underline; }
    @media (max-width: 560px) {
      .header { flex-wrap: wrap; gap: 12px; }
    }
  `,
})
export class SiteHeader implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);

  protected readonly loggingOut = signal(false);
  protected readonly logoutFailed = signal(false);

  ngOnInit(): void {
    this.auth.ensureUser().subscribe(); // po odświeżeniu strony przywróć nazwę zalogowanego
  }

  protected logout(): void {
    this.loggingOut.set(true);
    this.logoutFailed.set(false);
    this.auth.logout().subscribe({
      next: () => void this.router.navigateByUrl('/oferty'),
      error: () => {
        this.loggingOut.set(false);
        this.logoutFailed.set(true);
      },
      complete: () => this.loggingOut.set(false),
    });
  }
}
