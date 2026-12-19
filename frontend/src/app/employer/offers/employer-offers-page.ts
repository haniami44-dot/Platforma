import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { EmployersService } from '../../core/api/employers.service';
import { AuthService } from '../../core/auth/auth.service';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { OfferStatus } from '../../core/models/api.models';
import { formatDateTime } from '../../shared/labels';
import { OfferStatusBadge } from '../../shared/offer-status-badge';
import { StateMessage } from '../../shared/state-message';

type StatusFilter = '' | OfferStatus;

/**
 * Panel pracodawcy: lista własnych ofert (GET /api/employers/me/offers) i skrót do profilu firmy.
 * Zamknięcie zostawia zgłoszenia. Usunięcie jest możliwe tylko bez zgłoszeń.
 */
@Component({
  selector: 'app-employer-offers-page',
  imports: [RouterLink, StateMessage, OfferStatusBadge],
  template: `
    <header class="head">
      <div>
        <h1>Panel pracodawcy</h1>
        @if (profile.value(); as p) { <p class="company">{{ p.companyName }}</p> }
      </div>
      @if (profile.value()?.isApproved === false) {
        <button type="button" class="btn btn--primary" disabled title="Dostępne po zatwierdzeniu konta firmy">+ Nowa oferta</button>
      } @else {
        <a class="btn btn--primary" routerLink="/panel/oferty/nowa">+ Nowa oferta</a>
      }
    </header>

    @if (profile.value(); as p) {
      @if (!p.isApproved) {
        <p class="notice" role="status">
          Konto firmy czeka na zatwierdzenie. Publikowanie ofert będzie możliwe po zatwierdzeniu konta.
        </p>
      }
    }

    @if (auth.user()?.isDemo) {
      <div class="demo-note">
        <p>To osobna kopia firmy Firma DEMO. Inni testerzy mają własne oferty i oceny.</p>
        <button type="button" class="btn btn--outline" (click)="resetDemo()" [disabled]="resetting()">
          {{ resetting() ? 'Przywracanie…' : 'Przywróć dane demo' }}
        </button>
      </div>
      @if (resetError()) { <p class="action-error" role="alert">{{ resetError() }}</p> }
    }

    <h2 class="sr">Moje oferty</h2>
    @if (actionSuccess(); as message) {
      <p class="action-success" role="status">{{ message }}</p>
    }
    <div class="tabs" role="group" aria-label="Filtr statusu oferty">
      @for (tab of tabs; track tab.value) {
        <button type="button" class="tab" [class.tab--active]="status() === tab.value"
          [attr.aria-pressed]="status() === tab.value" (click)="status.set(tab.value)">{{ tab.label }}</button>
      }
    </div>

    @if (offers.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie ofert…" />
    } @else if (offers.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="offers.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (offers.value(); as list) {
      @if (list.items.length === 0) {
        @if (status() === '') {
          <app-state-message kind="empty" text="Nie masz jeszcze żadnych ofert. Utwórz pierwszą ofertę z zadaniem rekrutacyjnym." />
        } @else {
          <app-state-message kind="empty" text="Brak ofert w tym statusie." />
        }
      } @else {
        <ul class="list">
          @for (o of list.items; track o.offerId) {
            <li class="card" [class]="'card card--' + o.status">
              <div class="card__top">
                <a class="card__title" [routerLink]="['/panel/oferty', o.offerId]">{{ o.title }}</a>
                <app-offer-status-badge [status]="o.status" />
              </div>
              <p class="card__meta">
                @if (o.task; as task) {
                  Zadanie: <strong>{{ task.title }}</strong>@if (task.deadline) { · termin: {{ formatDate(task.deadline) }} }
                } @else {
                  Brak zadania w tej ofercie
                }
              </p>
              <ul class="stats">
                <li>Zgłoszenia: <strong>{{ o.applicationsCount }}{{ o.applicationLimit !== null ? '/' + o.applicationLimit : ' (bez limitu)' }}</strong></li>
                <li [class.stats--attention]="o.toReviewCount > 0">Do oceny:
                  @if (o.toReviewCount > 0) {
                    <a class="stats__link" routerLink="/panel/zgloszenia" [queryParams]="{ offerId: o.offerId, status: 'SubmittedForReview' }"><strong>{{ o.toReviewCount }}</strong></a>
                  } @else {
                    <strong>0</strong>
                  }
                </li>
                <li>Utworzono: {{ formatDate(o.createdAt) }}</li>
              </ul>
              <div class="actions">
                <a class="btn" [routerLink]="['/panel/oferty', o.offerId]">Szczegóły</a>
                @if (o.status !== 'Draft') {
                  <a class="btn" routerLink="/panel/zgloszenia" [queryParams]="{ offerId: o.offerId }">Zgłoszenia</a>
                }
                @if (o.status === 'Draft') {
                  <a class="btn" [routerLink]="['/panel/oferty', o.offerId, 'edytuj']">Edytuj</a>
                } @else {
                  <button type="button" class="btn" disabled title="Edycja opublikowanych ofert pojawi się później">Edytuj</button>
                }
                @if (pending()?.offerId === o.offerId) {
                  @if (pending()!.action === 'delete') {
                    <p class="confirm">Oferta „{{ o.title }}” {{ o.task ? 'i jej zadanie zostaną trwale usunięte.' : 'zostanie trwale usunięta.' }}</p>
                    <button type="button" class="btn delete-action" [disabled]="busy()" (click)="confirmAction()">
                      {{ busy() ? 'Usuwanie…' : 'Potwierdź trwałe usunięcie' }}
                    </button>
                  } @else {
                    <p class="confirm">Po zamknięciu oferty kandydaci nie będą mogli się zgłaszać.</p>
                    <button type="button" class="btn btn--primary" [disabled]="busy()" (click)="confirmAction()">
                      {{ busy() ? 'Zamykanie…' : 'Potwierdź zamknięcie' }}
                    </button>
                  }
                  <button type="button" class="btn" [disabled]="busy()" (click)="pending.set(null)">Anuluj</button>
                } @else {
                  @if (o.status === 'Open') {
                    <button type="button" class="btn" [disabled]="busy()" (click)="ask(o.offerId, 'close')">Zamknij ofertę</button>
                  }
                  @if (o.applicationsCount === 0) {
                    <button type="button" class="btn delete-action" [disabled]="busy()" (click)="ask(o.offerId, 'delete')">Usuń trwale</button>
                  } @else {
                    <p class="hint">Trwałe usunięcie jest dostępne dla ofert bez zgłoszeń.</p>
                  }
                }
              </div>
              @if (actionError() === o.offerId) {
                <p class="action-error" role="alert">{{ actionMessage() }}</p>
              }
            </li>
          }
        </ul>
      }
    }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin: 8px 0 16px; }
    h1 { margin: 0; font-size: 26px; }
    .company { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .notice { margin: 0 0 16px; padding: 12px 16px; border-radius: 14px; background: #fff3cd; color: #7a5a00; font-size: 14px; }
    .demo-note {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
      margin: 0 0 16px; padding: 12px 16px; border-radius: 14px; background: #eef4ff; font-size: 14px;
    }
    .demo-note p { margin: 0; }
    .demo-note .btn { padding: 6px 16px; font-size: 13px; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
    .tab { padding: 7px 16px; border: 2px solid var(--blue); border-radius: 999px; background: #fff; color: var(--text); font: inherit; font-size: 13px; cursor: pointer; }
    .tab--active { background: var(--blue); color: #fff; font-weight: 600; }
    .list { display: flex; flex-direction: column; gap: 14px; margin: 0; padding: 0; list-style: none; }
    .card { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 16px 20px; border-radius: 24px; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 8%); }
    .card--Open { background: #e7f6ec; }
    .card--Closed { background: #fde8e8; }
    .card--Draft { background: #eef0f3; }
    .card:hover { box-shadow: 0 4px 14px rgb(0 0 0 / 14%); }
    .card__top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .card__title { color: inherit; font-size: 17px; font-weight: 700; text-decoration: none; }
    .card__title::after { content: ''; position: absolute; inset: 0; border-radius: 24px; }
    .card__meta { margin: 0; color: var(--muted); font-size: 13px; }
    .stats { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
    .stats--attention { color: #1f4f9e; font-weight: 600; }
    .stats li { position: relative; }
    .stats__link { color: inherit; text-decoration: underline; }
    .actions { position: relative; display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
    .actions .btn { padding: 6px 16px; font-size: 13px; }
    .actions .btn[disabled] { opacity: 0.5; cursor: not-allowed; }
    .confirm, .hint { flex-basis: 100%; margin: 0; font-size: 13px; }
    .hint { color: var(--muted); }
    .delete-action { color: #9b1c1c; border-color: #9b1c1c; }
    .action-error { margin: 0; color: #9b1c1c; font-size: 13px; }
    .action-success { margin: 0 0 12px; color: #166534; font-size: 14px; }
    @media (max-width: 560px) { .head { flex-direction: column; align-items: flex-start; } }
  `,
})
export class EmployerOffersPage {
  private readonly api = inject(EmployersService);
  private readonly offersApi = inject(OfferManagementService);
  protected readonly auth = inject(AuthService);

  protected readonly pending = signal<{ offerId: string; action: 'close' | 'delete' } | null>(null);
  protected readonly busy = signal(false);
  protected readonly resetting = signal(false);
  protected readonly resetError = signal('');
  protected readonly actionError = signal('');
  protected readonly actionMessage = signal('');
  protected readonly actionSuccess = signal('');

  protected readonly tabs: { value: StatusFilter; label: string }[] = [
    { value: '', label: 'Wszystkie' },
    { value: 'Draft', label: 'Szkice' },
    { value: 'Open', label: 'Opublikowane' },
    { value: 'Closed', label: 'Zamknięte' },
  ];
  protected readonly status = signal<StatusFilter>('');

  protected readonly profile = rxResource({ stream: () => this.api.profile() });
  protected readonly offers = rxResource({
    params: () => this.status(),
    stream: ({ params }) => this.api.offers(params || undefined),
  });
  protected readonly errorText = computed(() => toUserMessage(this.offers.error()));
  protected readonly formatDate = formatDateTime;

  protected resetDemo(): void {
    this.resetting.set(true);
    this.resetError.set('');
    this.auth.resetDemo().subscribe({
      next: () => {
        this.resetting.set(false);
        this.offers.reload();
        this.profile.reload();
      },
      error: (error: unknown) => {
        this.resetting.set(false);
        this.resetError.set(toUserMessage(error));
      },
    });
  }

  protected ask(offerId: string, action: 'close' | 'delete'): void {
    this.actionError.set('');
    this.actionSuccess.set('');
    this.pending.set({ offerId, action });
  }

  protected confirmAction(): void {
    const pending = this.pending();
    if (!pending || this.busy()) return;
    this.busy.set(true);
    this.actionError.set('');
    const done = () => {
      this.pending.set(null);
      this.busy.set(false);
      this.actionSuccess.set(pending.action === 'delete' ? 'Oferta została trwale usunięta.' : 'Oferta została zamknięta.');
      this.offers.reload();
    };
    const failed = (error: unknown) => {
      this.busy.set(false);
      this.actionError.set(pending.offerId);
      this.actionMessage.set(toUserMessage(error));
    };
    if (pending.action === 'close') this.offersApi.closeOffer(pending.offerId).subscribe({ next: done, error: failed });
    else this.offersApi.deleteOffer(pending.offerId).subscribe({ next: done, error: failed });
  }
}
