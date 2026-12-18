import { Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { rxResource } from '@angular/core/rxjs-interop';
import { toUserMessage } from '../../core/api/api-error';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { TaskOwnerDto, TaskTemplateDto } from '../../core/models/api.models';
import { StateMessage } from '../../shared/state-message';
import { formatFileFormats, formatMinutes } from '../../shared/labels';

const CATEGORY_ORDER = [
  'IT',
  'Analiza danych',
  'UX/UI',
  'Marketing',
  'Sprzedaż i obsługa klienta',
  'Zarządzanie projektami',
  'Języki obce',
];

/** Krok 2, zanim powstanie zadanie: szablon albo puste zadanie. */
@Component({
  selector: 'app-template-step',
  imports: [FormsModule, StateMessage],
  template: `
    @if (catalog.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie szablonów…" />
    } @else if (catalog.error()) {
      <app-state-message kind="error" [text]="loadError()">
        <button type="button" class="btn btn--primary" (click)="catalog.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (view() === 'choose') {
      <section class="panel form">
        <h2>Jak chcesz przygotować zadanie?</h2>
        <p class="lead">Jedna oferta ma jedno zadanie. Szablon możesz potem dowolnie zmienić.</p>
        <div class="choices">
          <button type="button" class="choice" (click)="view.set('list')">
            <strong>Wybierz gotowy szablon</strong>
            <span>Zobaczysz treść, kryteria i materiały, zanim cokolwiek zapiszesz.</span>
          </button>
          <button type="button" class="choice" (click)="custom.emit()">
            <strong>Utwórz własne zadanie</strong>
            <span>Zaczniesz od pustego formularza.</span>
          </button>
        </div>
        <div class="actions">
          <button type="button" class="btn" (click)="back.emit()">← Wstecz</button>
        </div>
      </section>
    } @else if (view() === 'list') {
      <section class="panel form">
        <h2>Gotowe szablony</h2>
        <p class="lead">Szablon jest punktem wyjścia. Po wyborze edytujesz zadanie jak własne.</p>
        @for (group of groups(); track group.name) {
          <h3>{{ group.name }}</h3>
          <ul class="cards">
            @for (item of group.items; track item.templateId) {
              <li>
                <button type="button" class="card" (click)="open(item)">
                  <strong>{{ item.title }}</strong>
                  <span>{{ formatMinutes(item.timeLimitMinutes) }} · {{ skillLine(item) }}</span>
                </button>
              </li>
            }
          </ul>
        }
        <div class="actions">
          <button type="button" class="btn" (click)="view.set('choose')">← Wstecz</button>
        </div>
      </section>
    } @else if (selected(); as item) {
      <article class="panel form">
        <p class="hint">{{ item.categoryName }}</p>
        <h2>{{ item.title }}</h2>
        <ul class="facts">
          <li>Czas: {{ formatMinutes(item.timeLimitMinutes) }}</li>
          <li>Format odpowiedzi: {{ formatFormats(item.responseFormat) }}</li>
          <li>Próg zaliczenia: {{ item.passThreshold }}%</li>
        </ul>
        <h3>Kontekst</h3>
        <p class="text">{{ item.context }}</p>
        <h3>Treść polecenia</h3>
        <p class="text">{{ item.instructions }}</p>
        <h3>Umiejętności</h3>
        @if (item.choosesLanguage) {
          <p class="hint">Język wybierasz przy użyciu szablonu. Kryteria językowe dostaną ten skill.</p>
        } @else {
          <ul class="pill-list">
            @for (skill of item.skills; track skill.skillId) { <li class="pill">{{ skill.name }}</li> }
          </ul>
        }
        @if (item.files.length > 0) {
          <h3>Materiały wejściowe</h3>
          <ul class="files">
            @for (file of item.files; track file.fileName) {
              <li>{{ file.fileName }}</li>
            }
          </ul>
          <p class="hint">Kandydat dostanie te pliki dopiero po rozpoczęciu zadania.</p>
        }
        <h3>Kryteria oceny</h3>
        <ul class="criteria">
          @for (criterion of item.criteria; track criterion.sortOrder) {
            <li>
              <strong>{{ criterion.name }}</strong>
              <span class="weight">{{ criterion.weight }}%</span>
              <span class="weight">{{ criterion.skillName ? 'Ocenia: ' + criterion.skillName : 'Tylko wynik ogólny' }}</span>
              <p class="hint">{{ criterion.description }}</p>
            </li>
          }
        </ul>
        @if (item.graderNote) {
          <h3>Klucz oceny</h3>
          <p class="msg msg--warn">Kandydat tego nie zobaczy. Służy tylko do sprawdzenia rozwiązania.</p>
          <p class="text">{{ item.graderNote }}</p>
        }
        @if (item.choosesLanguage) {
          <label class="field">
            <span>Język zadania *</span>
            <select [ngModel]="languageId()" (ngModelChange)="languageId.set($event)" name="language">
              <option value="">Wybierz język…</option>
              @for (language of catalog.value()?.languages ?? []; track language.skillId) {
                <option [value]="language.skillId">{{ language.name }}</option>
              }
            </select>
          </label>
        }
        @if (error(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }
        <div class="actions">
          <button type="button" class="btn" (click)="view.set('list')" [disabled]="applying()">← Wróć do listy</button>
          <button type="button" class="btn btn--primary" [disabled]="applying()" (click)="apply(item)">
            {{ applying() ? 'Zapisywanie…' : 'Użyj tego szablonu' }}
          </button>
        </div>
      </article>
    }
  `,
  styleUrl: './wizard-form.scss',
  styles: `
    .choices { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .choice, .card {
      display: flex; flex-direction: column; gap: 6px; text-align: left; padding: 16px;
      border: 2px solid var(--blue); border-radius: 12px; background: #fff; color: var(--text);
      font: inherit; cursor: pointer;
    }
    .choice span, .card span { color: var(--muted); font-size: 13px; }
    .cards { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
    .facts { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
    .text { margin: 0; white-space: pre-line; font-size: 14px; font-weight: 400; }
    .files, .criteria { margin: 0; padding-left: 18px; font-size: 14px; font-weight: 400; }
    .criteria { display: flex; flex-direction: column; gap: 10px; list-style: none; padding: 0; }
    .weight { margin-left: 8px; padding: 1px 8px; border-radius: 999px; background: #e8f5ff; font-size: 12px; font-weight: 700; }
    @media (max-width: 640px) { .choices { grid-template-columns: 1fr; } }
  `,
})
export class TemplateStep {
  private readonly api = inject(OfferManagementService);

  readonly offerId = input.required<string>();
  readonly applied = output<TaskOwnerDto>();
  readonly custom = output<void>();
  readonly back = output<void>();

  protected readonly catalog = rxResource({ stream: () => this.api.templates() });
  protected readonly view = signal<'choose' | 'list' | 'preview'>('choose');
  protected readonly selected = signal<TaskTemplateDto | null>(null);
  protected readonly languageId = signal('');
  protected readonly applying = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly formatMinutes = formatMinutes;
  protected readonly formatFormats = formatFileFormats;

  protected readonly loadError = computed(() => toUserMessage(this.catalog.error(), 'Nie udało się wczytać szablonów.'));

  protected readonly groups = computed(() => {
    const items = this.catalog.value()?.templates ?? [];
    return CATEGORY_ORDER
      .map((name) => ({ name, items: items.filter((item) => item.categoryName === name) }))
      .filter((group) => group.items.length > 0);
  });

  protected skillLine(item: TaskTemplateDto): string {
    if (item.choosesLanguage) return 'język do wyboru';
    return item.skills.map((skill) => skill.name).join(', ');
  }

  protected open(item: TaskTemplateDto): void {
    this.selected.set(item);
    this.languageId.set('');
    this.error.set(null);
    this.view.set('preview');
  }

  protected apply(item: TaskTemplateDto): void {
    if (item.choosesLanguage && !this.languageId()) {
      this.error.set('Wybierz język zadania.');
      return;
    }

    this.applying.set(true);
    this.error.set(null);
    this.api.applyTemplate(this.offerId(), item.templateId, item.choosesLanguage ? this.languageId() : null).subscribe({
      next: (task) => {
        this.applying.set(false);
        this.applied.emit(task);
      },
      error: (err: unknown) => {
        this.applying.set(false);
        this.error.set(toUserMessage(err, 'Nie udało się użyć szablonu.'));
      },
    });
  }
}
