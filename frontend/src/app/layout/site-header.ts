import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/**
 * Nagłówek wg ekran_startowy.png. Logowanie Microsoft i panel pracodawcy
 * pojawią się w kolejnych etapach - na razie przyciski są nieaktywne.
 */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <header class="header">
      <a class="logo" routerLink="/oferty" aria-label="Strona główna">LOGO</a>
      <nav class="nav" aria-label="Główna nawigacja">
        <a routerLink="/oferty" routerLinkActive="active">Oferty</a>
      </nav>
      <div class="actions">
        <button type="button" class="btn btn--outline" disabled title="Wkrótce">Dla pracodawcy</button>
        <button type="button" class="btn btn--primary" disabled title="Wkrótce">Zaloguj się</button>
      </div>
    </header>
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
      gap: 12px;
    }
    @media (max-width: 560px) {
      .header { flex-wrap: wrap; gap: 12px; }
    }
  `,
})
export class SiteHeader {}
