import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { toUserMessage } from '../core/api/api-error';
import { EmployersService } from '../core/api/employers.service';
import { AuthService } from '../core/auth/auth.service';
import { CompanyMark } from '../shared/company-mark';

/** Nagłówek wg ekran_startowy.png. Panel pracodawcy pojawi się w późniejszym etapie. */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, CompanyMark],
  template: `
    <header class="header">
      <a class="logo" routerLink="/oferty" aria-label="JobProof, strona główna">
        <img src="/branding/jobproof.png" alt="JobProof" />
      </a>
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
      </nav>
      <div class="actions">
        @if (!auth.isLoggedIn()) {
          <button type="button" class="btn btn--outline" (click)="startDemo()" [disabled]="startingDemo()">
            {{ startingDemo() ? 'Otwieranie…' : 'Wypróbuj demo' }}
          </button>
        }
        @if (auth.user(); as user) {
          @if (user.profileType === 'Employer') {
            <a class="mark-link" routerLink="/panel/profil" aria-label="Profil firmy">
              <app-company-mark [name]="companyName()" [src]="companyLogo()" alt="" />
            </a>
          } @else {
            <a class="user" routerLink="/profil" title="Mój profil ({{ user.email }})">{{ (user.firstName + ' ' + user.lastName).trim() || user.email }}</a>
          }
          <button type="button" class="btn btn--primary" (click)="logout()" [disabled]="loggingOut()">Wyloguj</button>
        } @else {
          <a class="btn btn--primary" routerLink="/logowanie" [queryParams]="{ returnUrl: router.url }">Zaloguj się</a>
        }
      </div>
    </header>
    @if (logoutFailed()) {
      <p class="logout-error" role="alert">Nie udało się wylogować. Spróbuj ponownie.</p>
    }
    @if (demoError()) {
      <p class="logout-error" role="alert">{{ demoError() }}</p>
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
    .logo { display: block; line-height: 0; text-decoration: none; }
    .logo img { display: block; height: 36px; width: auto; }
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
    .mark-link { display: block; line-height: 0; border-radius: 12px; }
    .mark-link app-company-mark { width: 40px; height: 40px; border-radius: 12px; font-size: 13px; }
    .mark-link:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
    .logout-error { color: #9b1c1c; max-width: 1052px; margin: 0 auto; padding: 0 24px; }
    .user:hover { text-decoration: underline; }
    @media (max-width: 560px) {
      .header { flex-wrap: wrap; gap: 12px; }
    }
  `,
})
export class SiteHeader implements OnInit {
  protected readonly auth = inject(AuthService);
  protected readonly employers = inject(EmployersService);
  protected readonly router = inject(Router);
  protected readonly companyLogo = this.employers.logoUrl;
  protected readonly companyName = signal('');

  protected readonly loggingOut = signal(false);
  protected readonly logoutFailed = signal(false);
  protected readonly startingDemo = signal(false);
  protected readonly demoError = signal<string | null>(null);
  private trackedLogoUser: string | null | undefined = undefined;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      const id = user?.profileType === 'Employer' ? user.userId : null;
      if (id === this.trackedLogoUser) return;
      this.trackedLogoUser = id;
      this.companyName.set('');
      if (id) {
        this.employers.refreshLogo().subscribe();
        this.employers.profile().subscribe({
          next: (profile) => {
            if (this.trackedLogoUser === id) this.companyName.set(profile.companyName);
          },
        });
      } else {
        this.employers.clearLogo();
      }
    });
  }

  ngOnInit(): void {
    this.auth.ensureUser().subscribe(); // po odświeżeniu strony przywróć nazwę zalogowanego
  }

  protected startDemo(): void {
    this.startingDemo.set(true);
    this.demoError.set(null);
    this.auth.startDemo().subscribe({
      next: (user) => {
        this.startingDemo.set(false);
        if (user?.profileType === 'Employer') void this.router.navigateByUrl('/panel');
        else this.demoError.set('Nie udało się otworzyć konta demonstracyjnego.');
      },
      error: (error: unknown) => {
        this.startingDemo.set(false);
        this.demoError.set(toUserMessage(error));
      },
    });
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
