import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { Component, OnDestroy, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toUserMessage } from '../../core/api/api-error';
import { DictionariesService } from '../../core/api/dictionaries.service';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { OfferDto, OfferRequest, TaskOwnerDto, WorkDimension, WorkMode } from '../../core/models/api.models';
import { WORK_DIMENSION_LABELS, WORK_MODE_LABELS } from '../../shared/labels';
import { OfferFormDraft, WizardDrafts } from './wizard-drafts';

/** Krok 1 kreatora: dane oferty. Zapis: POST /api/offers (nowa) albo PUT /api/offers/{id} (szkic). */
@Component({
  selector: 'app-offer-step',
  imports: [FormsModule],
  template: `
    <form class="panel form" (ngSubmit)="save()" novalidate>
      <h2>Dane oferty</h2>
      <p class="lead">Oferta zostanie zapisana jako szkic. Opublikujesz ją na końcu, po dodaniu zadania i rubryki.</p>

      <label class="field">
        <span>Tytuł oferty *</span>
        <input name="title" [ngModel]="title()" (ngModelChange)="title.set($event)" />
        @if (fieldError('title'); as e) { <em class="err">{{ e }}</em> }
      </label>
      <div class="grid">
        <label class="field">
          <span>Stanowisko *</span>
          <input name="position" [ngModel]="position()" (ngModelChange)="position.set($event)" />
          @if (fieldError('position'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Lokalizacja *</span>
          <input name="city" placeholder="np. Warszawa" [ngModel]="city()" (ngModelChange)="city.set($event)" />
          @if (fieldError('city'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Tryb pracy *</span>
          <select name="workMode" [ngModel]="workMode()" (ngModelChange)="workMode.set($event)">
            <option value="">Wybierz…</option>
            @for (m of modes; track m.value) { <option [value]="m.value">{{ m.label }}</option> }
          </select>
          @if (fieldError('workMode'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Wymiar pracy *</span>
          <select name="workDimension" [ngModel]="workDimension()" (ngModelChange)="workDimension.set($event)">
            <option value="">Wybierz…</option>
            @for (d of dimensions; track d.value) { <option [value]="d.value">{{ d.label }}</option> }
          </select>
          @if (fieldError('workDimension'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Kategoria</span>
          <select name="categoryId" [ngModel]="categoryId()" (ngModelChange)="categoryId.set($event)">
            <option value="">Bez kategorii</option>
            @for (c of categories.value() ?? []; track c.categoryId) { <option [value]="c.categoryId">{{ c.name }}</option> }
          </select>
        </label>
        <label class="field">
          <span>Limit zgłoszeń</span>
          <input name="applicationLimit" type="number" min="1" step="1" placeholder="bez limitu"
            [ngModel]="applicationLimit()" (ngModelChange)="applicationLimit.set($event)" />
          <small>Zostaw puste, jeśli oferta ma nie mieć limitu.</small>
          @if (fieldError('applicationLimit'); as e) { <em class="err">{{ e }}</em> }
        </label>
      </div>
      <label class="field">
        <span>Opis oferty *</span>
        <textarea name="description" rows="5" [ngModel]="description()" (ngModelChange)="description.set($event)"></textarea>
        @if (fieldError('description'); as e) { <em class="err">{{ e }}</em> }
      </label>

      <h3>Wymagane umiejętności</h3>
      <p class="hint">Wybierz umiejętności, które sprawdzisz w zadaniu. Gotowy szablon doda umiejętności ze swoich kryteriów.</p>
      <label class="field">
        <select aria-label="Dodaj umiejętność" (change)="addSkill($event)">
          <option value="">Dodaj umiejętność z listy…</option>
          @for (group of availableGroups(); track group.name) {
            <optgroup [label]="group.name">
              @for (s of group.skills; track s.skillId) { <option [value]="s.skillId">{{ s.name }}</option> }
            </optgroup>
          }
        </select>
      </label>
      @if (selectedSkills().length > 0) {
        <ul class="pill-list" aria-label="Wybrane umiejętności">
          @for (s of selectedSkills(); track s.skillId) {
            <li class="pill">{{ s.name }}
              <button type="button" (click)="removeSkill(s.skillId)" [attr.aria-label]="'Usuń umiejętność ' + s.name">×</button>
            </li>
          }
        </ul>
      }
      @if (fieldError('skillIds'); as e) { <em class="err">{{ e }}</em> }

      @if (formError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }

      <div class="actions">
        <button type="submit" class="btn btn--primary" [disabled]="saving()">
          {{ saving() ? 'Zapisywanie…' : 'Zapisz i przejdź do zadania' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './wizard-form.scss',
})
export class OfferStep implements OnInit, OnDestroy {
  private readonly drafts = inject(WizardDrafts);
  private baseline!: OfferFormDraft;
  private persisted = false;
  private readonly api = inject(OfferManagementService);
  private readonly dictionaries = inject(DictionariesService);
  protected readonly categories = rxResource({ stream: () => this.dictionaries.categories() });
  protected readonly skills = rxResource({ stream: () => this.dictionaries.skills() });

  /** Edytowany szkic (null = nowa oferta). */
  readonly offer = input<OfferDto | null>(null);
  readonly task = input<TaskOwnerDto | null>(null);
  readonly saved = output<OfferDto>();

  protected readonly modes = (Object.keys(WORK_MODE_LABELS) as WorkMode[]).map((value) => ({ value, label: WORK_MODE_LABELS[value] }));
  protected readonly dimensions = (Object.keys(WORK_DIMENSION_LABELS) as WorkDimension[]).map((value) => ({
    value,
    label: WORK_DIMENSION_LABELS[value],
  }));

  protected readonly title = signal('');
  protected readonly position = signal('');
  protected readonly description = signal('');
  protected readonly city = signal('');
  protected readonly workMode = signal<WorkMode | ''>('');
  protected readonly workDimension = signal<WorkDimension | ''>('');
  protected readonly categoryId = signal('');
  protected readonly applicationLimit = signal<number | null>(null);

  protected readonly skillIds = signal<string[]>([]);

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly selectedSkills = computed(() => {
    const all = this.skills.value() ?? [];
    const owned = this.task()?.skills ?? this.offer()?.taskPreview?.skills ?? [];
    return this.skillIds().map((skillId) =>
      all.find((skill) => skill.skillId === skillId)
      ?? owned.find((skill) => skill.skillId === skillId)
      ?? { skillId, name: 'Umiejętność spoza katalogu' });
  });

  protected readonly availableGroups = computed(() => {
    const categories = this.categories.value() ?? [];
    const skills = this.skills.value() ?? [];
    const taken = new Set(this.skillIds());
    return categories
      .map((c) => ({ name: c.name, skills: skills.filter((s) => s.categoryId === c.categoryId && !taken.has(s.skillId)) }))
      .filter((g) => g.skills.length > 0);
  });

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (!this.title().trim()) e['title'] = 'Podaj tytuł oferty.';
    if (!this.position().trim()) e['position'] = 'Podaj stanowisko.';
    if (!this.city().trim()) e['city'] = 'Podaj lokalizację.';
    if (!this.workMode()) e['workMode'] = 'Wybierz tryb pracy.';
    if (!this.workDimension()) e['workDimension'] = 'Wybierz wymiar pracy.';
    if (!this.description().trim()) e['description'] = 'Dodaj opis oferty.';
    const limit = this.applicationLimit();
    if (limit !== null && limit !== ('' as unknown) && !(Number.isInteger(limit) && limit > 0)) {
      e['applicationLimit'] = 'Limit musi być dodatnią liczbą całkowitą.';
    }
    return e;
  });

  ngOnInit(): void {
    const o = this.offer();
    const taskSkills = this.task()?.skills ?? o?.taskPreview?.skills;
    this.baseline = {
      title: o?.title ?? '',
      position: o?.position ?? '',
      description: o?.description ?? '',
      city: o?.city ?? '',
      workMode: o?.workMode ?? '',
      workDimension: o?.workDimension ?? '',
      categoryId: o?.category?.categoryId ?? '',
      applicationLimit: o?.applicationLimit ?? null,
      skillIds: taskSkills?.map((skill) => skill.skillId) ?? [...(o?.draftSkillIds ?? [])],
    };
    const fields = { ...this.baseline, ...this.drafts.offer };
    this.title.set(fields.title);
    this.position.set(fields.position);
    this.description.set(fields.description);
    this.city.set(fields.city);
    this.workMode.set(fields.workMode);
    this.workDimension.set(fields.workDimension);
    this.categoryId.set(fields.categoryId);
    this.applicationLimit.set(fields.applicationLimit);
    this.skillIds.set(fields.skillIds);
  }

  ngOnDestroy(): void {
    if (this.persisted) return;
    const fields: OfferFormDraft = {
      title: this.title(), position: this.position(), description: this.description(),
      city: this.city(), workMode: this.workMode(), workDimension: this.workDimension(),
      categoryId: this.categoryId(), applicationLimit: this.applicationLimit(), skillIds: this.skillIds(),
    };
    this.drafts.offer = Object.fromEntries(
      (Object.keys(fields) as (keyof OfferFormDraft)[]).filter((key) =>
        JSON.stringify(fields[key]) !== JSON.stringify(this.baseline[key]))
        .map((key) => [key, fields[key]]),
    );
  }

  protected addSkill(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const id = select.value;
    select.value = '';
    if (id && !this.skillIds().includes(id)) this.skillIds.update((list) => [...list, id]);
  }

  protected removeSkill(skillId: string): void {
    this.skillIds.update((list) => list.filter((id) => id !== skillId));
  }

  protected fieldError(field: string): string | null {
    if (!this.submitted()) return null;
    return this.errors()[field] ?? this.serverErrors()[field]?.[0] ?? null;
  }

  protected save(): void {
    this.submitted.set(true);
    this.formError.set(null);
    this.serverErrors.set({});
    if (Object.keys(this.errors()).length > 0) return;

    const limit = this.applicationLimit();
    const request: OfferRequest = {
      title: this.title().trim(),
      position: this.position().trim(),
      description: this.description().trim(),
      city: this.city().trim(),
      workMode: this.workMode() as WorkMode,
      workDimension: this.workDimension() as WorkDimension,
      applicationLimit: limit === null || limit === ('' as unknown) ? null : limit,
      categoryId: this.categoryId() || null,
      skillIds: this.skillIds(),
    };
    const existing = this.offer();
    this.saving.set(true);
    (existing ? this.api.updateOffer(existing.offerId, request) : this.api.createOffer(request)).subscribe({
      next: (offer) => {
        this.persisted = true;
        this.drafts.offer = {};
        this.saving.set(false);
        this.saved.emit(offer);
      },
      error: (err: unknown) => {
        this.saving.set(false);
        const details = err instanceof HttpErrorResponse ? err.error?.details : null;
        if (details && typeof details === 'object') this.serverErrors.set(details as Record<string, string[]>);
        this.formError.set(toUserMessage(err));
      },
    });
  }
}
