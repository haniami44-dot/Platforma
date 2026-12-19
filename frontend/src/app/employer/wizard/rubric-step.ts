import { Component, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { toUserMessage } from '../../core/api/api-error';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { RubricCriterionPreviewDto, TaskOwnerDto } from '../../core/models/api.models';
import { LevelHint } from '../../shared/level-hint';
import { WizardDrafts } from './wizard-drafts';
import {
  CriterionDraft,
  LEVEL_NUMBERS,
  emptyCriterion,
  missingSkillNames as uncoveredSkillNames,
  toDrafts,
  toRubricRequest,
  validateRubric,
} from './rubric-validation';

/**
 * Krok 3 kreatora: rubryka oceny (4 poziomy 0-3 na kryterium, suma wag = 100).
 * Zapis: PUT /api/tasks/{taskId}/rubric. Backend przyjmuje tylko kompletną rubrykę,
 * więc zapisujemy ją dopiero po przejściu walidacji.
 */
@Component({
  selector: 'app-rubric-step',
  imports: [FormsModule, LevelHint],
  template: `
    <form class="panel form" (ngSubmit)="save()" novalidate>
      <h2>Rubryka oceny</h2>
      <p class="lead">
        Dodaj kryteria oceny z wagami. Każde kryterium ma dokładnie 4 poziomy (0 – najniższy, 3 – najwyższy)
        i może mieć jedną umiejętność z listy zadania. Kryterium bez umiejętności liczy się tylko do wyniku ogólnego.
        Przed publikacją każda wymagana umiejętność musi być w co najmniej jednym kryterium.
      </p>

      <div class="total" [class.total--ok]="validation().total === 100" [class.total--bad]="validation().total !== 100" role="status">
        Suma wag: <strong>{{ validation().total }}%</strong> / 100%
        @if (validation().total === 100) { <span>✓</span> }
      </div>

      @for (c of criteria(); track $index; let i = $index) {
        <fieldset class="criterion">
          <legend>Kryterium {{ i + 1 }}</legend>
          <div class="grid">
            <label class="field">
              <span>Nazwa *</span>
              <input [name]="'name-' + i" [ngModel]="c.name" (ngModelChange)="patch(i, { name: $event })" />
              @if (error(i)?.name; as e) { <em class="err">{{ e }}</em> }
            </label>
            <label class="field">
              <span>Waga (%) *</span>
              <input [name]="'weight-' + i" type="number" min="1" max="100" step="1" [ngModel]="c.weight" (ngModelChange)="patch(i, { weight: $event })" />
              @if (error(i)?.weight; as e) { <em class="err">{{ e }}</em> }
            </label>
          </div>
          <label class="field">
            <span>Opis kryterium *</span>
            <textarea [name]="'description-' + i" rows="2" [ngModel]="c.description" (ngModelChange)="patch(i, { description: $event })"></textarea>
            @if (error(i)?.description; as e) { <em class="err">{{ e }}</em> }
          </label>
          <div class="field">
            <span [id]="'skill-label-' + i">Umiejętność</span>
            <div class="chips" role="group" [attr.aria-labelledby]="'skill-label-' + i">
              <button
                type="button"
                class="chip"
                [class.chip--active]="!c.skillId"
                [attr.aria-pressed]="!c.skillId"
                (click)="patch(i, { skillId: null })"
              >
                Bez umiejętności
              </button>
              @for (s of task().skills; track s.skillId) {
                <button
                  type="button"
                  class="chip"
                  [class.chip--active]="c.skillId === s.skillId"
                  [attr.aria-pressed]="c.skillId === s.skillId"
                  (click)="chooseSkill(i, s.skillId)"
                >
                  {{ s.name }}
                </button>
              }
            </div>
            @if (unknownSkill(c.skillId)) {
              <em class="err">Ta umiejętność nie należy do tego zadania.</em>
            }
          </div>
          <div class="levels">
            @for (n of levelNumbers; track n) {
              <label class="field">
                <span>Poziom {{ n }}{{ n === 0 ? ' (najniższy)' : n === 3 ? ' (najwyższy)' : '' }} * <app-level-hint [level]="n" /></span>
                <textarea [name]="'level-' + i + '-' + n" rows="2" [ngModel]="c.levels[n]" (ngModelChange)="setLevel(i, n, $event)"></textarea>
                @if (error(i)?.levels?.[n]; as e) { <em class="err">{{ e }}</em> }
              </label>
            }
          </div>
          <button type="button" class="remove" (click)="remove(i)">Usuń kryterium</button>
        </fieldset>
      }

      <button type="button" class="btn add" (click)="add()">+ Dodaj kryterium</button>

      <div class="suggestions">
        <p class="hint">Gotowe kryteria ze skilli ogólnych. Nie dodają się same i nie dostają umiejętności — po wstawieniu możesz je edytować.</p>
        <div class="suggestion-list">
          @for (name of generalCriteria; track name) {
            <button type="button" class="btn" [disabled]="hasCriterion(name)" (click)="addSuggested(name)">{{ name }}</button>
          }
        </div>
      </div>

      @if (missingSkillNames().length > 0) {
        <p class="msg msg--warn" role="status">
          Brakuje przypisania umiejętności: {{ missingSkillNames().join(', ') }}. Przed publikacją każda wymagana umiejętność musi być na co najmniej jednym kryterium.
        </p>
      } @else if (task().skills.length > 0) {
        <p class="msg msg--ok" role="status">Każda wymagana umiejętność jest przypisana do co najmniej jednego kryterium.</p>
      }

      @if (submitted() && validation().general; as g) { <p class="msg msg--warn" role="alert">{{ g }}</p> }
      @if (formError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }

      <div class="actions">
        <button type="button" class="btn" (click)="back.emit()">← Wstecz</button>
        <button type="submit" class="btn btn--primary" [disabled]="saving()">
          {{ saving() ? 'Zapisywanie…' : 'Zapisz i przejdź do podglądu' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './wizard-form.scss',
  styles: `
    .total { padding: 10px 14px; border-radius: 12px; font-size: 14px; }
    .total--ok { background: #e6f6ec; color: #1d6b3a; }
    .total--bad { background: #fff3cd; color: #7a5a00; }
    .criterion { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 14px 16px; border: 2px solid #cfe6f8; border-radius: 16px; }
    .criterion legend { padding: 0 8px; font-size: 13px; font-weight: 700; }
    .levels { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .remove { align-self: flex-start; border: 0; background: none; color: #9b1c1c; font: inherit; font-size: 13px; text-decoration: underline; cursor: pointer; }
    .add { align-self: flex-start; }
    .suggestions { display: flex; flex-direction: column; gap: 8px; }
    .suggestion-list { display: flex; flex-wrap: wrap; gap: 8px; }
    .hint { margin: 0; color: var(--muted); font-size: 13px; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip {
      padding: 4px 12px;
      border: 2px solid var(--blue);
      border-radius: 10px;
      background: #fff;
      color: var(--text);
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .chip--active { background: var(--blue); color: #fff; }
    @media (max-width: 640px) { .levels { grid-template-columns: 1fr; } }
  `,
})
export class RubricStep implements OnInit, OnDestroy {
  private readonly drafts = inject(WizardDrafts);
  private baseline: CriterionDraft[] = [];
  private persisted = false;
  private readonly api = inject(OfferManagementService);

  readonly task = input.required<TaskOwnerDto>();
  readonly saved = output<RubricCriterionPreviewDto[]>();
  readonly back = output<void>();

  protected readonly levelNumbers = LEVEL_NUMBERS;
  /** Nazwy z kategorii „Skille ogólne”. To propozycje kryteriów, nie skille przypisane do zadania. */
  protected readonly generalCriteria = [
    'Analityczne myślenie',
    'Kreatywność',
    'Komunikacja pisemna',
    'Skrupulatność',
    'Prezentowanie wyników',
    'Argumentacja',
  ];
  protected readonly criteria = signal<CriterionDraft[]>([]);
  protected readonly validation = computed(() => validateRubric(this.criteria()));
  protected readonly missingSkillNames = computed(() => uncoveredSkillNames(this.task().skills, this.criteria()));

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);

  ngOnInit(): void {
    const existing = toDrafts(this.task().rubricPreview);
    this.baseline = existing.length > 0 ? existing : [emptyCriterion()];
    const draft = this.drafts.rubric;
    this.criteria.set(draft?.taskId === this.task().taskId
      ? draft.criteria.map((criterion) =>
          this.unknownSkill(criterion.skillId) ? { ...criterion, skillId: null } : criterion)
      : this.baseline);
  }

  ngOnDestroy(): void {
    if (this.persisted) return;
    const criteria = this.criteria();
    this.drafts.rubric = JSON.stringify(criteria) === JSON.stringify(this.baseline)
      ? null
      : { taskId: this.task().taskId, criteria };
  }

  /** Błędy kryterium widoczne dopiero po pierwszej próbie zapisu. */
  protected error(index: number) {
    return this.submitted() ? this.validation().criteria[index] : null;
  }

  /** Skill zapisany wcześniej, którego nie ma już na liście zadania. */
  protected unknownSkill(skillId: string | null): boolean {
    return !!skillId && !this.task().skills.some((skill) => skill.skillId === skillId);
  }

  /** Jedno kryterium ma najwyżej jeden skill. Ponowne kliknięcie odznacza wybór. */
  protected chooseSkill(index: number, skillId: string): void {
    const current = this.criteria()[index]?.skillId;
    this.patch(index, { skillId: current === skillId ? null : skillId });
  }

  protected patch(index: number, change: Partial<CriterionDraft>): void {
    this.criteria.update((list) => list.map((c, i) => (i === index ? { ...c, ...change } : c)));
  }

  protected setLevel(index: number, level: number, value: string): void {
    this.criteria.update((list) =>
      list.map((c, i) => (i === index ? { ...c, levels: c.levels.map((l, n) => (n === level ? value : l)) } : c)),
    );
  }

  protected add(): void {
    this.criteria.update((list) => [...list, emptyCriterion()]);
  }

  protected hasCriterion(name: string): boolean {
    return this.criteria().some((criterion) => criterion.name.trim() === name);
  }

  /** Wstawia gotowe kryterium. Puste pierwsze pole zastępuje, żeby nie zostawiać pustego wiersza. */
  protected addSuggested(name: string): void {
    if (this.hasCriterion(name)) return;
    const draft: CriterionDraft = {
      name,
      description: `Ocena umiejętności: ${name}.`,
      weight: null,
      skillId: null,
      levels: ['Brak realizacji', 'Spełnia część wymagań', 'Spełnia większość wymagań', 'Spełnia wymagania w pełni'],
    };
    this.criteria.update((list) => {
      const blank = list.length === 1 && !list[0].name.trim() && !list[0].description.trim() && list[0].weight === null;
      return blank ? [draft] : [...list, draft];
    });
  }

  protected remove(index: number): void {
    this.criteria.update((list) => list.filter((_, i) => i !== index));
  }

  protected save(): void {
    this.submitted.set(true);
    this.formError.set(null);
    if (!this.validation().ok) return;

    this.saving.set(true);
    this.api.saveRubric(this.task().taskId, toRubricRequest(this.criteria())).subscribe({
      next: (rubric) => {
        this.persisted = true;
        this.drafts.rubric = null;
        this.saving.set(false);
        this.saved.emit(rubric.criteria);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const details = err instanceof HttpErrorResponse ? err.error?.details : null;
        const detail = details && typeof details === 'object'
          ? Object.values(details as Record<string, string[]>).flat()[0]
          : undefined;
        this.formError.set(detail || toUserMessage(err));
      },
    });
  }
}
