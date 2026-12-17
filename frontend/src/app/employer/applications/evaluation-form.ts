import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input, output, signal } from '@angular/core';
import { toUserMessage } from '../../core/api/api-error';
import { EmployerReviewService } from '../../core/api/employer-review.service';
import { ApplicationDetailDto, RubricCriterionDto } from '../../core/models/api.models';
import { LevelHint } from '../../shared/level-hint';
import { StateMessage } from '../../shared/state-message';
import { previewContribution, previewScore } from './score-preview';

const COMMENT_MAX = 200;
const FEEDBACK_MAX = 2000;

/**
 * Formularz oceny rozwiązania (rubryka zadania): dokładnie jeden poziom 0-3 na kryterium,
 * opcjonalne komentarze i feedback, podgląd wyniku oraz potwierdzenie przed wysłaniem.
 * Ocena jest ostateczna. Wynik końcowy liczy backend - tu tylko podgląd według wzoru z kontraktu.
 */
@Component({
  selector: 'app-evaluation-form',
  imports: [StateMessage, LevelHint],
  template: `
    @if (rubric.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie rubryki oceny…" />
    } @else if (rubric.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="rubric.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (rubric.value(); as r) {
      <section class="form" aria-labelledby="eval-heading">
        <h2 id="eval-heading">Ocena rozwiązania</h2>
        <p class="hint">
          Wybierz dokładnie jeden poziom (0–3) dla każdego kryterium. Komentarze i ogólny feedback są opcjonalne.
          Zapisana ocena jest ostateczna i nie można jej zmienić.
        </p>

        @if (!confirming()) {
          @for (c of criteria(); track c.criterionId) {
            <fieldset class="criterion" [class.criterion--missing]="attempted() && picked()[c.criterionId] === undefined">
              <legend>
                {{ c.name }} <span class="weight">waga {{ c.weight }}%</span>
              </legend>
              @if (c.description) { <p class="criterion__desc">{{ c.description }}</p> }
              <div class="levels">
                @for (l of c.levels; track l.criterionLevelId) {
                  <label class="level" [class.level--on]="picked()[c.criterionId] === l.levelNumber">
                    <input type="radio" [name]="'level-' + c.criterionId" [value]="l.levelNumber"
                      [checked]="picked()[c.criterionId] === l.levelNumber" (change)="pick(c.criterionId, l.levelNumber)" />
                    <strong>{{ l.levelNumber }} <app-level-hint [level]="l.levelNumber" /></strong>
                    <span>{{ l.description }}</span>
                  </label>
                }
              </div>
              @if (chosen(c); as level) {
                <p class="chosen">
                  Wybrano poziom {{ level.levelNumber }}: {{ level.description }}
                  · wkład {{ contribution(c) }} z {{ c.weight }}
                </p>
              } @else if (attempted()) {
                <p class="error" role="alert">Wybierz poziom dla tego kryterium.</p>
              }
              <label class="field">
                Komentarz do kryterium (opcjonalnie)
                <textarea rows="2" [maxLength]="commentMax" [value]="comments()[c.criterionId] ?? ''"
                  (input)="setComment(c.criterionId, $event)"></textarea>
                <small>{{ (comments()[c.criterionId] ?? '').length }}/{{ commentMax }}</small>
              </label>
            </fieldset>
          }

          <label class="field">
            Ogólny feedback dla kandydata (opcjonalnie)
            <textarea rows="4" [maxLength]="feedbackMax" [value]="feedback()" (input)="setFeedback($event)"></textarea>
            <small>{{ feedback().length }}/{{ feedbackMax }}</small>
          </label>
        }

        <div class="preview" [class.preview--pass]="score().isComplete && score().isPassed"
          [class.preview--fail]="score().isComplete && !score().isPassed" aria-live="polite">
          <div class="preview__score">{{ score().percentage }}%</div>
          <div>
            <strong>Podgląd wyniku (orientacyjny)</strong>
            <p>
              @if (score().isComplete) {
                {{ score().isPassed ? 'Zaliczone' : 'Niezaliczone' }} · próg zaliczenia {{ passThreshold() }}%
              } @else {
                Wybrano {{ pickedCount() }} z {{ criteria().length }} kryteriów · próg zaliczenia {{ passThreshold() }}%
              }
            </p>
            <p class="preview__note">Wynik = suma (waga × poziom ÷ 3). Ostateczny wynik wylicza system po zapisaniu.</p>
          </div>
        </div>

        @if (serverError()) { <p class="error" role="alert">{{ serverError() }}</p> }

        @if (!confirming()) {
          <div class="actions">
            <button type="button" class="btn btn--primary" (click)="review()">Sprawdź i zapisz ocenę</button>
          </div>
        } @else {
          <section class="confirm" role="alertdialog" aria-labelledby="confirm-heading">
            <h3 id="confirm-heading">Potwierdź zapisanie oceny</h3>
            <p>
              <strong>Ocena jest ostateczna.</strong> Po zapisaniu nie będzie można jej zmienić ani ocenić rozwiązania ponownie.
            </p>
            <ul>
              @for (c of criteria(); track c.criterionId) {
                <li>{{ c.name }}: poziom <strong>{{ picked()[c.criterionId] }}</strong> (waga {{ c.weight }}%)</li>
              }
            </ul>
            <div class="actions">
              <button type="button" class="btn" [disabled]="sending()" (click)="confirming.set(false)">Wróć do edycji</button>
              <button type="button" class="btn btn--primary" [disabled]="sending()" (click)="send()">
                {{ sending() ? 'Zapisywanie…' : 'Tak, zapisz ocenę' }}
              </button>
            </div>
          </section>
        }
      </section>
    }
  `,
  styles: `
    .form { margin-top: 24px; }
    h2 { margin: 0 0 6px; font-size: 18px; }
    .hint { margin: 0 0 16px; color: var(--muted); font-size: 13px; }
    .criterion { margin: 0 0 16px; padding: 14px 16px; border: 1px solid #d5dce6; border-radius: 16px; background: #fff; }
    .criterion--missing { border-color: #b3261e; }
    legend { padding: 0 6px; font-weight: 700; }
    .weight { margin-left: 6px; padding: 2px 8px; border-radius: 6px; background: #e3efff; color: #1f4f9e; font-size: 11px; font-weight: 700; }
    .criterion__desc { margin: 0 0 10px; color: var(--muted); font-size: 13px; }
    .levels { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 8px; }
    .level { display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; align-items: start; padding: 10px 12px; border: 2px solid #d5dce6; border-radius: 12px; font-size: 13px; cursor: pointer; }
    .level input { grid-row: 1 / span 2; margin-top: 3px; }
    .level--on { border-color: var(--blue); background: #eef5ff; }
    .chosen { margin: 8px 0 0; color: #1f4f9e; font-size: 13px; }
    .field { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; font-size: 13px; font-weight: 600; }
    .field textarea { padding: 8px 10px; border: 1px solid #c3ccd8; border-radius: 10px; font: inherit; font-weight: 400; resize: vertical; }
    .field small { align-self: flex-end; color: var(--muted); font-weight: 400; }
    .error { margin: 6px 0 0; color: #b3261e; font-size: 13px; }
    .preview { display: flex; align-items: center; gap: 18px; margin-top: 16px; padding: 14px 20px; border-radius: 20px; background: #eef3f9; }
    .preview--pass { background: #dff5e6; color: #14532d; }
    .preview--fail { background: #fdecec; color: #7f1d1d; }
    .preview p { margin: 2px 0 0; font-size: 13px; }
    .preview__note { color: var(--muted); font-size: 12px !important; }
    .preview__score { min-width: 90px; font-size: 32px; font-weight: 800; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 16px; }
    .confirm { margin-top: 16px; padding: 16px 20px; border: 2px solid var(--blue); border-radius: 18px; background: #fff; }
    .confirm h3 { margin: 0 0 6px; font-size: 16px; }
    .confirm ul { margin: 8px 0 0; padding-left: 20px; font-size: 14px; }
  `,
})
export class EvaluationForm {
  private readonly api = inject(EmployerReviewService);

  readonly application = input.required<ApplicationDetailDto>();
  /** Backend przyjął ocenę (lub zgłoszenie było już ocenione) - rodzic odświeża widok. */
  readonly evaluated = output<void>();

  protected readonly commentMax = COMMENT_MAX;
  protected readonly feedbackMax = FEEDBACK_MAX;

  protected readonly rubric = rxResource({
    params: () => this.application().taskId,
    stream: ({ params }) => this.api.rubric(params),
  });
  protected readonly errorText = computed(() => toUserMessage(this.rubric.error()));
  protected readonly criteria = computed(() =>
    [...(this.rubric.value()?.criteria ?? [])].sort((a, b) => a.sortOrder - b.sortOrder),
  );
  protected readonly passThreshold = computed(() => this.application().task.passThreshold);

  /** Wybrany numer poziomu (0-3) dla każdego kryterium. */
  protected readonly picked = signal<Record<string, number>>({});
  protected readonly comments = signal<Record<string, string>>({});
  protected readonly feedback = signal('');
  protected readonly attempted = signal(false);
  protected readonly confirming = signal(false);
  protected readonly sending = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly pickedCount = computed(() => this.criteria().filter((c) => this.picked()[c.criterionId] !== undefined).length);
  protected readonly score = computed(() =>
    previewScore(
      this.criteria().map((c) => c.weight),
      this.criteria().map((c) => this.picked()[c.criterionId] ?? null),
      this.passThreshold(),
    ),
  );

  protected pick(criterionId: string, levelNumber: number): void {
    this.picked.update((p) => ({ ...p, [criterionId]: levelNumber }));
  }

  protected chosen(c: RubricCriterionDto) {
    const level = this.picked()[c.criterionId];
    return level === undefined ? undefined : c.levels.find((l) => l.levelNumber === level);
  }

  protected contribution(c: RubricCriterionDto): number {
    return previewContribution(c.weight, this.picked()[c.criterionId] ?? null);
  }

  protected setComment(criterionId: string, event: Event): void {
    const value = (event.target as HTMLTextAreaElement).value;
    this.comments.update((m) => ({ ...m, [criterionId]: value }));
  }

  protected setFeedback(event: Event): void {
    this.feedback.set((event.target as HTMLTextAreaElement).value);
  }

  /** Krok 1: sprawdź kompletność i poproś o potwierdzenie (ocena jest ostateczna). */
  protected review(): void {
    this.attempted.set(true);
    this.serverError.set(null);
    if (this.score().isComplete) this.confirming.set(true);
  }

  /** Krok 2: POST /submissions/{id}/evaluation. */
  protected send(): void {
    const submissionId = this.application().submissionId;
    if (!submissionId) return;
    this.sending.set(true);
    this.serverError.set(null);
    this.api
      .evaluate(submissionId, {
        criterionEvaluations: this.criteria().map((c) => ({
          criterionId: c.criterionId,
          criterionLevelId: c.levels.find((l) => l.levelNumber === this.picked()[c.criterionId])!.criterionLevelId,
          comment: this.comments()[c.criterionId]?.trim() || null,
        })),
        feedback: this.feedback().trim() || null,
      })
      .subscribe({
        next: () => {
          this.sending.set(false);
          this.evaluated.emit();
        },
        error: (err: unknown) => {
          this.sending.set(false);
          this.confirming.set(false);
          const code = err instanceof HttpErrorResponse ? (err.error?.code as string | undefined) : undefined;
          if (code === 'EVALUATION_ALREADY_EXISTS' || code === 'INVALID_APPLICATION_STATE') {
            this.evaluated.emit(); // stan zmienił się po stronie serwera - pokaż aktualną ocenę
            return;
          }
          this.serverError.set(toUserMessage(err));
        },
      });
  }
}
