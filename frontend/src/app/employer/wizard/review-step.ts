import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { OfferDto, TaskOwnerDto } from '../../core/models/api.models';
import {
  WORK_DIMENSION_LABELS,
  WORK_MODE_LABELS,
  formatDateTime,
  formatFileFormats,
  formatMinutes,
} from '../../shared/labels';
import { missingSkillNames, toDrafts, validateRubric } from './rubric-validation';

/** Krok 4 kreatora: podgląd oferty i zadania, lista wymagań i publikacja (POST /api/offers/{id}/publish). */
@Component({
  selector: 'app-review-step',
  imports: [RouterLink],
  template: `
    @if (isPublished()) {
      <section class="panel done" role="status">
        <h2>Oferta została opublikowana</h2>
        <p>Studenci mogą teraz zobaczyć ofertę „{{ offer().title }}” i aplikować na zadanie.</p>
        <div class="actions">
          <a class="btn btn--primary" [routerLink]="['/panel/oferty', offer().offerId]">Zobacz ofertę</a>
          <a class="btn" routerLink="/panel">Wróć do panelu</a>
        </div>
      </section>
    } @else {
      <section class="panel block" aria-labelledby="check-title">
        <h2 id="check-title">Gotowość do publikacji</h2>
        <ul class="checklist">
          @for (c of checks(); track c.label) {
            <li [class.ok]="c.ok">{{ c.ok ? '✓' : '✗' }} {{ c.label }}</li>
          }
        </ul>
      </section>

      <article class="panel block" aria-labelledby="offer-title">
        <h2 id="offer-title">Podgląd oferty</h2>
        <h3>{{ offer().title }}</h3>
        <ul class="pill-list" aria-label="Warunki pracy">
          <li class="pill">{{ offer().position }}</li>
          <li class="pill">{{ offer().city }}</li>
          <li class="pill">{{ modeLabels[offer().workMode] }}</li>
          <li class="pill">{{ dimensionLabels[offer().workDimension] }}</li>
          @if (offer().category; as category) { <li class="pill">{{ category.name }}</li> }
        </ul>
        <p class="text">{{ offer().description }}</p>
        <p class="muted">Limit zgłoszeń: {{ offer().applicationLimit ?? 'brak' }}</p>
      </article>

      <article class="panel block" aria-labelledby="task-title">
        <h2 id="task-title">Podgląd zadania</h2>
        <h3>{{ task().title }}</h3>
        <p class="text">{{ task().preliminaryDescription }}</p>
        <ul class="facts">
          <li>Czas: {{ formatMinutes(task().timeLimitMinutes) }}</li>
          <li>Termin: {{ task().deadline ? formatDate(task().deadline!) : 'brak' }}</li>
          <li>Format: {{ formatFormats(task().responseFormat) }}</li>
          <li>Próg zaliczenia: {{ task().passThreshold }}%</li>
        </ul>
        <ul class="pill-list" aria-label="Umiejętności">
          @for (s of task().skills; track s.skillId) { <li class="pill">{{ s.name }}</li> }
        </ul>
        <details>
          <summary>Treść polecenia (kandydat zobaczy ją dopiero po rozpoczęciu zadania)</summary>
          <p class="text">{{ task().detailedDescription }}</p>
        </details>
        @if (task().graderNote) {
          <h3>Klucz oceny</h3>
          <p class="muted">Widoczny tylko dla Ciebie.</p>
          <p class="text">{{ task().graderNote }}</p>
        }
        <h3>Materiały wejściowe</h3>
        @if (materials.isLoading()) {
          <p class="muted">Ładowanie materiałów…</p>
        } @else if (materials.error()) {
          <p class="muted">Nie udało się wczytać listy materiałów.</p>
        } @else if ((materials.value() ?? []).length === 0) {
          <p class="muted">Brak materiałów. Kandydat rozwiązuje zadanie na podstawie treści.</p>
        } @else {
          <ul class="facts">
            @for (file of materials.value(); track file.materialId) {
              <li>{{ file.fileName }}</li>
            }
          </ul>
          <p class="muted">Kandydat dostanie te pliki po rozpoczęciu zadania.</p>
        }
      </article>

      <article class="panel block" aria-labelledby="rubric-title">
        <h2 id="rubric-title">Rubryka oceny</h2>
        @if (task().rubricPreview.length === 0) {
          <p class="muted">Rubryka nie została jeszcze dodana.</p>
        } @else {
          <ul class="rubric">
            @for (c of task().rubricPreview; track c.criterionId) {
              <li>
                <strong>{{ c.name }}</strong> <span class="weight">{{ c.weight }}%</span>
                <span class="weight">{{ skillName(c.skillId) ? 'Ocenia: ' + skillName(c.skillId) : 'Tylko wynik ogólny' }}</span>
                <p class="muted">{{ c.description }}</p>
                <ol start="0">
                  @for (l of c.levels; track l.levelNumber) { <li>{{ l.description }}</li> }
                </ol>
              </li>
            }
          </ul>
        }
      </article>

      @if (!approved()) {
        <p class="msg msg--warn" role="status">Konto firmy czeka na zatwierdzenie, więc nie możesz jeszcze opublikować oferty. Szkic jest zapisany.</p>
      }
      @if (error(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }

      <div class="actions">
        <button type="button" class="btn" (click)="back.emit()">← Wstecz</button>
        <a class="btn" routerLink="/panel">Zapisz szkic i wróć do panelu</a>
        <button type="button" class="btn btn--primary" [disabled]="!canPublish() || publishing()" (click)="publish()">
          {{ publishing() ? 'Publikowanie…' : 'Opublikuj ofertę' }}
        </button>
      </div>
    }
  `,
  styleUrl: './wizard-form.scss',
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    .block { display: flex; flex-direction: column; gap: 10px; }
    .text { margin: 0; white-space: pre-line; }
    .muted { margin: 0; color: var(--muted); font-size: 13px; }
    .facts { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
    .checklist { display: flex; flex-direction: column; gap: 4px; margin: 0; padding: 0; list-style: none; font-size: 14px; color: #9b1c1c; }
    .checklist .ok { color: #1d6b3a; }
    .rubric { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 0; list-style: none; }
    .rubric ol { margin: 4px 0 0; padding-left: 22px; font-size: 13px; }
    .weight { margin-left: 8px; padding: 1px 8px; border-radius: 999px; background: #e8f5ff; font-size: 12px; font-weight: 700; }
    .done { text-align: center; }
    .done .actions { justify-content: center; }
    details { font-size: 14px; }
    summary { cursor: pointer; font-weight: 600; }
  `,
})
export class ReviewStep {
  private readonly api = inject(OfferManagementService);
  protected readonly materials = rxResource({
    params: () => this.task().taskId,
    stream: ({ params }) => this.api.materials(params),
  });

  readonly offer = input.required<OfferDto>();
  readonly task = input.required<TaskOwnerDto>();
  /** Czy konto pracodawcy jest zatwierdzone (publikowanie wymaga zatwierdzenia). */
  readonly approved = input(true);
  readonly publishedOffer = output<OfferDto>();
  readonly back = output<void>();

  protected readonly modeLabels = WORK_MODE_LABELS;
  protected readonly dimensionLabels = WORK_DIMENSION_LABELS;
  protected readonly formatDate = formatDateTime;
  protected readonly formatMinutes = formatMinutes;
  protected readonly formatFormats = formatFileFormats;

  protected skillName(skillId: string | null): string | null {
    if (!skillId) return null;
    return this.task().skills.find((skill) => skill.skillId === skillId)?.name ?? null;
  }

  protected readonly publishing = signal(false);
  protected readonly isPublished = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly checks = computed(() => {
    const rubric = validateRubric(toDrafts(this.task().rubricPreview));
    const rubricComplete =
      rubric.criteria.length > 0 &&
      rubric.criteria.every((e) => !e.name && !e.description && !e.weight && e.levels.every((l) => !l));
    const missing = missingSkillNames(this.task().skills, this.task().rubricPreview);
    return [
      { label: 'Oferta ma komplet danych', ok: true },
      { label: 'Zadanie ma opis, treść, limit czasu, format i próg zaliczenia', ok: true },
      { label: 'Zadanie ma co najmniej jedną wymaganą umiejętność', ok: this.task().skills.length > 0 },
      { label: 'Rubryka ma co najmniej jedno kryterium z nazwą, opisem i 4 opisanymi poziomami', ok: rubricComplete },
      { label: `Suma wag kryteriów wynosi 100% (teraz: ${rubric.total}%)`, ok: rubric.total === 100 },
      {
        label: missing.length === 0
          ? 'Każda wymagana umiejętność jest przypisana do co najmniej jednego kryterium'
          : `Brakuje przypisania umiejętności: ${missing.join(', ')}.`,
        ok: missing.length === 0,
      },
      { label: 'Konto firmy jest zatwierdzone', ok: this.approved() },
    ];
  });
  protected readonly canPublish = computed(() => this.checks().every((c) => c.ok));

  protected publish(): void {
    this.publishing.set(true);
    this.error.set(null);
    this.api.publishOffer(this.offer().offerId).subscribe({
      next: (offer) => {
        this.publishing.set(false);
        this.isPublished.set(true);
        this.publishedOffer.emit(offer);
      },
      error: (err: unknown) => {
        this.publishing.set(false);
        // Przy 400 backend podaje konkretny powód (np. brak rubryki) - pokazujemy go.
        const reason = err instanceof HttpErrorResponse && (err.status === 400 || err.status === 409)
          ? (err.error?.message as string | undefined)
          : undefined;
        this.error.set(reason || toUserMessage(err));
      },
    });
  }
}

