import { HttpErrorResponse } from '@angular/common/http';
import { rxResource } from '@angular/core/rxjs-interop';
import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { toUserMessage } from '../../core/api/api-error';
import { DictionariesService } from '../../core/api/dictionaries.service';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { FileFormat, SkillDto, TaskMaterialDto, TaskOwnerDto, TaskRequest } from '../../core/models/api.models';
import { formatFileSize } from '../../shared/labels';

const ALL_FORMATS: FileFormat[] = [
  'pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'zip', 'txt',
  'py', 'cs', 'java', 'js', 'ts', 'sql', 'ipynb', 'csv', 'md', 'json',
];
/** Domyślny limit jednego pliku z kontraktu (10 MB); liczba plików (3) jest stałą platformy. */
const DEFAULT_MAX_FILE_SIZE = 10_485_760;

/** ISO (UTC) -> wartość pola datetime-local w strefie przeglądarki. */
function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Krok 2 kreatora: zadanie. Zapis: POST /api/offers/{offerId}/task (nowe) albo PUT /api/tasks/{taskId}. */
@Component({
  selector: 'app-task-step',
  imports: [FormsModule],
  template: `
    <form class="panel form" (ngSubmit)="save()" novalidate>
      <h2>Zadanie rekrutacyjne</h2>
      <p class="lead">Jedna oferta ma jedno zadanie. Szablon jest punktem startu i każde pole możesz zmienić. Kandydat zobaczy treść polecenia dopiero po rozpoczęciu.</p>

      <label class="field">
        <span>Nazwa zadania *</span>
        <input name="title" [ngModel]="title()" (ngModelChange)="title.set($event)" />
        @if (fieldError('title'); as e) { <em class="err">{{ e }}</em> }
      </label>
      <label class="field">
        <span>Kontekst zadania (widoczny przed rozpoczęciem) *</span>
        <textarea name="preliminaryDescription" rows="3" [ngModel]="preliminaryDescription()" (ngModelChange)="preliminaryDescription.set($event)"></textarea>
        @if (fieldError('preliminaryDescription'); as e) { <em class="err">{{ e }}</em> }
      </label>
      <label class="field">
        <span>Treść polecenia (widoczna po rozpoczęciu) *</span>
        <textarea name="detailedDescription" rows="6" [ngModel]="detailedDescription()" (ngModelChange)="detailedDescription.set($event)"></textarea>
        @if (fieldError('detailedDescription'); as e) { <em class="err">{{ e }}</em> }
      </label>
      <label class="field">
        <span>Klucz oceny (tylko dla Ciebie)</span>
        <textarea name="graderNote" rows="3" [ngModel]="graderNote()" (ngModelChange)="graderNote.set($event)"></textarea>
        <small>Kandydat tego nie zobaczy. Wpisz tu oczekiwane liczby albo fakty, jeśli zadanie ma jednoznaczny wynik.</small>
      </label>

      <h3>Warunki wykonania</h3>
      <div class="grid">
        <label class="field">
          <span>Limit czasu (minuty) *</span>
          <input name="timeLimitMinutes" type="number" min="1" step="1" [ngModel]="timeLimitMinutes()" (ngModelChange)="timeLimitMinutes.set($event)" />
          <small>Czas liczony od kliknięcia „Rozpocznij” przez kandydata.</small>
          @if (fieldError('timeLimitMinutes'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Termin wykonania (opcjonalnie)</span>
          <input name="deadline" type="datetime-local" [ngModel]="deadline()" (ngModelChange)="deadline.set($event)" />
          <small>Termin końcowy zadania. Pole opcjonalne.</small>
          @if (fieldError('deadline'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Próg zaliczenia (%) *</span>
          <input name="passThreshold" type="number" min="0" max="100" step="1" [ngModel]="passThreshold()" (ngModelChange)="passThreshold.set($event)" />
          @if (fieldError('passThreshold'); as e) { <em class="err">{{ e }}</em> }
        </label>
      </div>

      <fieldset class="checks">
        <legend>Dozwolone formaty plików *</legend>
        @for (f of formats; track f) {
          <label class="check">
            <input type="checkbox" [name]="'format-' + f" [checked]="responseFormat().includes(f)" (change)="toggleFormat(f)" /> {{ f.toUpperCase() }}
          </label>
        }
      </fieldset>
      <p class="hint">Link i odpowiedź tekstowa są zawsze dozwolone. Kandydat może dodać maksymalnie 3 pliki, każdy do 10 MB.</p>
      @if (fieldError('responseFormat'); as e) { <em class="err">{{ e }}</em> }

      <h3>Wymagane umiejętności *</h3>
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

      @if (task(); as current) {
        <h3>Materiały wejściowe dla kandydata</h3>
        <p class="hint">CSV, XLSX, PDF, PNG albo JPG. Najwyżej 3 pliki, każdy do 10 MB. Kandydat dostanie je dopiero po rozpoczęciu zadania. To nie są pliki jego rozwiązania.</p>
        @if (materials().length > 0) {
          <ul class="materials" aria-label="Materiały wejściowe">
            @for (file of materials(); track file.materialId) {
              <li>
                <button type="button" class="file-link" (click)="downloadMaterial(file)">{{ file.fileName }}</button>
                <span>{{ fileSize(file.fileSizeBytes) }}</span>
                <button type="button" (click)="removeMaterial(file)" [attr.aria-label]="'Usuń materiał ' + file.fileName" [disabled]="uploading()">Usuń</button>
              </li>
            }
          </ul>
        }
        @if (materials().length < 3) {
          <label class="field">
            <span>Dodaj materiał</span>
            <input type="file" accept=".csv,.xlsx,.pdf,.png,.jpg,.jpeg" (change)="addMaterial($event)" [disabled]="uploading()" />
          </label>
        }
        @if (materialError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }
      } @else {
        <p class="hint">Materiały wejściowe dodasz po zapisaniu zadania.</p>
      }

      @if (formError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }

      <div class="actions">
        <button type="button" class="btn" (click)="back.emit()">← Wstecz</button>
        <button type="submit" class="btn btn--primary" [disabled]="saving()">
          {{ saving() ? 'Zapisywanie…' : 'Zapisz i przejdź do rubryki' }}
        </button>
      </div>
    </form>
  `,
  styleUrl: './wizard-form.scss',
  styles: `
    .materials { display: flex; flex-direction: column; gap: 6px; margin: 0; padding: 0; list-style: none; font-size: 14px; font-weight: 400; }
    .materials li { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    .file-link, .materials button { border: 0; background: none; padding: 0; font: inherit; color: var(--blue); cursor: pointer; }
  `,
})
export class TaskStep implements OnInit {
  private readonly api = inject(OfferManagementService);
  private readonly dictionaries = inject(DictionariesService);
  protected readonly catalog = rxResource({
    stream: () => forkJoin({ skills: this.dictionaries.skills(), categories: this.dictionaries.categories() }),
  });

  readonly offerId = input.required<string>();
  /** Zadanie do edycji (null = nowe zadanie). */
  readonly task = input<TaskOwnerDto | null>(null);
  readonly saved = output<TaskOwnerDto>();
  readonly back = output<void>();

  protected readonly formats = ALL_FORMATS;

  protected readonly title = signal('');
  protected readonly preliminaryDescription = signal('');
  protected readonly detailedDescription = signal('');
  protected readonly graderNote = signal('');
  protected readonly materials = signal<TaskMaterialDto[]>([]);
  protected readonly uploading = signal(false);
  protected readonly materialError = signal<string | null>(null);
  protected readonly fileSize = formatFileSize;
  protected readonly timeLimitMinutes = signal<number | null>(null);
  protected readonly deadline = signal('');
  protected readonly passThreshold = signal<number | null>(60);
  protected readonly responseFormat = signal<FileFormat[]>(['pdf']);
  protected readonly skillIds = signal<string[]>([]);

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly selectedSkills = computed<SkillDto[]>(() => {
    const all = this.catalog.value()?.skills ?? [];
    const owned = this.task()?.skills ?? [];
    return this.skillIds()
      .map((id) => all.find((skill) => skill.skillId === id)
        ?? owned
          .filter((skill) => skill.skillId === id)
          .map((skill) => ({ skillId: skill.skillId, name: skill.name, categoryId: '' }))[0])
      .filter((skill): skill is SkillDto => !!skill);
  });

  protected readonly availableGroups = computed(() => {
    const value = this.catalog.value();
    if (!value) return [];
    const taken = new Set(this.skillIds());
    return value.categories
      .map((c) => ({ name: c.name, skills: value.skills.filter((s) => s.categoryId === c.categoryId && !taken.has(s.skillId)) }))
      .filter((g) => g.skills.length > 0);
  });

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (!this.title().trim()) e['title'] = 'Podaj tytuł zadania.';
    if (!this.preliminaryDescription().trim()) e['preliminaryDescription'] = 'Dodaj kontekst zadania.';
    if (!this.detailedDescription().trim()) e['detailedDescription'] = 'Dodaj treść polecenia.';
    const minutes = this.timeLimitMinutes();
    if (!(typeof minutes === 'number' && Number.isInteger(minutes) && minutes > 0)) {
      e['timeLimitMinutes'] = 'Podaj limit czasu jako dodatnią liczbę minut.';
    }
    const pass = this.passThreshold();
    if (!(typeof pass === 'number' && Number.isInteger(pass) && pass >= 0 && pass <= 100)) {
      e['passThreshold'] = 'Próg musi być liczbą całkowitą od 0 do 100.';
    }
    if (this.deadline() && !(new Date(this.deadline()).getTime() > Date.now())) {
      e['deadline'] = 'Termin musi być w przyszłości.';
    }
    if (this.responseFormat().length === 0) e['responseFormat'] = 'Wybierz co najmniej jeden format.';
    if (this.skillIds().length === 0) e['skillIds'] = 'Wybierz co najmniej jedną umiejętność.';
    return e;
  });

  ngOnInit(): void {
    const t = this.task();
    if (!t) return;
    this.title.set(t.title);
    this.preliminaryDescription.set(t.preliminaryDescription);
    this.detailedDescription.set(t.detailedDescription);
    this.graderNote.set(t.graderNote ?? '');
    this.timeLimitMinutes.set(t.timeLimitMinutes);
    this.deadline.set(toLocalInput(t.deadline));
    this.passThreshold.set(t.passThreshold);
    this.responseFormat.set([...t.responseFormat]);
    this.skillIds.set(t.skills.map((s) => s.skillId));
    this.api.materials(t.taskId).subscribe({
      next: (files) => this.materials.set(files),
      error: (err: unknown) => this.materialError.set(toUserMessage(err, 'Nie udało się wczytać materiałów.')),
    });
  }

  protected addMaterial(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const task = this.task();
    if (!file || !task) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    if (!extension || !['csv', 'xlsx', 'pdf', 'png', 'jpg', 'jpeg'].includes(extension)) {
      this.materialError.set('Materiał musi być plikiem CSV, XLSX, PDF, PNG albo JPG.');
      return;
    }
    if (file.size > DEFAULT_MAX_FILE_SIZE) {
      this.materialError.set('Materiał może mieć najwyżej 10 MB.');
      return;
    }
    this.uploading.set(true);
    this.materialError.set(null);
    this.api.uploadMaterial(task.taskId, file).subscribe({
      next: (saved) => {
        this.uploading.set(false);
        this.materials.update((list) => [...list, saved]);
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.materialError.set(toUserMessage(err, 'Nie udało się dodać materiału.'));
      },
    });
  }

  protected removeMaterial(file: TaskMaterialDto): void {
    const task = this.task();
    if (!task) return;
    this.uploading.set(true);
    this.materialError.set(null);
    this.api.deleteMaterial(task.taskId, file.materialId).subscribe({
      next: () => {
        this.uploading.set(false);
        this.materials.update((list) => list.filter((item) => item.materialId !== file.materialId));
      },
      error: (err: unknown) => {
        this.uploading.set(false);
        this.materialError.set(toUserMessage(err, 'Nie udało się usunąć materiału.'));
      },
    });
  }

  protected downloadMaterial(file: TaskMaterialDto): void {
    const task = this.task();
    if (!task) return;
    this.api.downloadMaterial(task.taskId, file).subscribe({
      error: (err: unknown) => this.materialError.set(toUserMessage(err, 'Nie udało się pobrać materiału.')),
    });
  }

  protected toggleFormat(format: FileFormat): void {
    this.responseFormat.update((list) => (list.includes(format) ? list.filter((f) => f !== format) : [...list, format]));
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

    const existing = this.task();
    const request: TaskRequest = {
      title: this.title().trim(),
      preliminaryDescription: this.preliminaryDescription().trim(),
      detailedDescription: this.detailedDescription().trim(),
      passThreshold: this.passThreshold() as number,
      timeLimitMinutes: this.timeLimitMinutes() as number,
      deadline: this.deadline() ? new Date(this.deadline()).toISOString() : null,
      responseFormat: this.responseFormat(),
      maxFileSizeBytes: existing?.maxFileSizeBytes ?? DEFAULT_MAX_FILE_SIZE,
      skillIds: this.skillIds(),
      graderNote: this.graderNote().trim() || null,
    };
    this.saving.set(true);
    (existing ? this.api.updateTask(existing.taskId, request) : this.api.createTask(this.offerId(), request)).subscribe({
      next: (task) => {
        this.saving.set(false);
        this.saved.emit(task);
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

