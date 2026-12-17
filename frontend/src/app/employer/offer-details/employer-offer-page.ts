import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { OffersService } from '../../core/api/offers.service';
import {
  WORK_DIMENSION_LABELS,
  WORK_MODE_LABELS,
  formatDateTime,
  formatFileFormats,
  formatMinutes,
} from '../../shared/labels';
import { OfferStatusBadge } from '../../shared/offer-status-badge';
import { StateMessage } from '../../shared/state-message';

/**
 * Szczegóły oferty w panelu pracodawcy (tylko odczyt): GET /api/offers/{offerId}
 * (właściciel może pobrać także własne oferty Draft i Closed). Edycja i zamykanie - kolejny etap.
 */
@Component({
  selector: 'app-employer-offer-page',
  imports: [RouterLink, StateMessage, OfferStatusBadge],
  template: `
    <a class="back-link" routerLink="/panel">← Wróć do panelu</a>

    @if (offer.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie oferty…" />
    } @else if (offer.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="offer.reload()">Spróbuj ponownie</button>
        <a class="btn" routerLink="/panel">Wróć do panelu</a>
      </app-state-message>
    } @else if (offer.value(); as o) {
      <article class="panel">
        <header class="head">
          <div>
            <p class="kind kind--offer">Oferta</p>
            <h1>{{ o.title }}</h1>
            <p class="meta">{{ o.employer.companyName }} · {{ o.city }}</p>
          </div>
          <app-offer-status-badge [status]="o.status" />
        </header>
        <ul class="pill-list" aria-label="Warunki pracy">
          <li class="pill">{{ o.position }}</li>
          <li class="pill">{{ dimensionLabels[o.workDimension] }}</li>
          <li class="pill">{{ modeLabels[o.workMode] }}</li>
          @if (o.category; as category) { <li class="pill">{{ category.name }}</li> }
        </ul>

        <section class="section">
          <h2>O ofercie</h2>
          <p>{{ o.description }}</p>
          <p class="muted">
            Utworzono: {{ formatDate(o.createdAt) }} ·
            Zgłoszenia: {{ o.applicationsCount }}{{ o.applicationLimit !== null ? '/' + o.applicationLimit : ' (bez limitu)' }}
          </p>
        </section>

        <section class="section">
          <h2>Zadanie</h2>
          @if (o.taskPreview; as task) {
            <p><strong>{{ task.title }}</strong></p>
            <p>{{ task.preliminaryDescription }}</p>
            <ul class="facts">
              <li>Czas: {{ formatMinutes(task.timeLimitMinutes) }}</li>
              @if (task.deadline) { <li>Termin: {{ formatDate(task.deadline) }}</li> }
              <li>Format: {{ formatFormats(task.responseFormat) }}</li>
              <li>Próg zaliczenia: {{ task.passThreshold }}%</li>
            </ul>
            @if (task.skills.length > 0) {
              <ul class="pill-list" aria-label="Umiejętności">
                @for (s of task.skills; track s.skillId) { <li class="pill">{{ s.name }}</li> }
              </ul>
            }
          } @else {
            <p class="muted">Ta oferta nie ma jeszcze przypisanego zadania.</p>
          }
        </section>

        <div class="actions">
          @if (o.status === 'Draft') {
            <a class="btn btn--primary" [routerLink]="['/panel/oferty', o.offerId, 'edytuj']">Edytuj i opublikuj</a>
          } @else {
            <button type="button" class="btn" disabled title="Edycja opublikowanych ofert pojawi się później">Edytuj ofertę</button>
          }
          @if (o.status === 'Open') {
            <button type="button" class="btn" disabled title="Dostępne w kolejnym etapie">Zamknij ofertę</button>
          }
        </div>
      </article>
    }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    h1 { margin: 0; font-size: 24px; }
    h2 { margin: 0 0 8px; font-size: 17px; }
    .meta { margin: 4px 0 12px; color: var(--muted); font-size: 14px; }
    .section { margin-top: 20px; }
    .section p { margin: 0 0 8px; }
    .muted { color: var(--muted); font-size: 13px; }
    .facts { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 8px 0; padding: 0; list-style: none; font-size: 13px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 24px; }
    .actions .btn[disabled] { opacity: 0.5; cursor: not-allowed; }
  `,
})
export class EmployerOfferPage {
  private readonly api = inject(OffersService);

  /** Parametr trasy `panel/oferty/:offerId` (withComponentInputBinding). */
  readonly offerId = input.required<string>();

  protected readonly offer = rxResource({
    params: () => this.offerId(),
    stream: ({ params }) => this.api.get(params),
  });
  protected readonly errorText = computed(() =>
    toUserMessage(this.offer.error(), 'Ta oferta nie istnieje lub nie masz do niej dostępu.'),
  );

  protected readonly modeLabels = WORK_MODE_LABELS;
  protected readonly dimensionLabels = WORK_DIMENSION_LABELS;
  protected readonly formatDate = formatDateTime;
  protected readonly formatMinutes = formatMinutes;
  protected readonly formatFormats = formatFileFormats;
}
