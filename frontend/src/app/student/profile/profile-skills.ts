import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { toUserMessage } from '../../core/api/api-error';
import { DictionariesService } from '../../core/api/dictionaries.service';
import { UsersService } from '../../core/api/users.service';
import { SkillLevel } from '../../core/models/api.models';
import { StateMessage } from '../../shared/state-message';

interface DeclaredSkill {
  skillId: string;
  name: string;
  declaredLevel: SkillLevel;
}

const LEVELS: SkillLevel[] = [0, 1, 2, 3];

/**
 * „Moje umiejętności”: GET/PUT /api/students/me/skills.
 * Zadeklarowane edytuje student (PUT). Potwierdzone tylko wyświetlamy -
 * ich wyliczanie jest po stronie backendu, a frontend nie ma jak ich zmienić.
 */
@Component({
  selector: 'app-profile-skills',
  imports: [RouterLink, StateMessage],
  template: `
    @if (data.isLoading() && !data.hasValue()) {
      <app-state-message kind="loading" text="Ładowanie umiejętności…" />
    } @else if (data.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="data.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else {
      <section class="panel section" aria-labelledby="declared-title">
        <h2 id="declared-title">Umiejętności zadeklarowane</h2>
        <p class="hint">
          Wybierz z listy umiejętności, które posiadasz, i oceń swój poziom (0 – najniższy, 3 – najwyższy).
          To Twoja własna deklaracja, nie jest weryfikowana przez platformę.
        </p>

        <label class="add">
          <span>Dodaj umiejętność</span>
          <select aria-label="Dodaj umiejętność" (change)="add($event)">
            <option value="">Wybierz z listy…</option>
            @for (group of availableGroups(); track group.name) {
              <optgroup [label]="group.name">
                @for (s of group.skills; track s.skillId) { <option [value]="s.skillId">{{ s.name }}</option> }
              </optgroup>
            }
          </select>
        </label>

        @if (declared().length === 0) {
          <p class="empty">Nie zadeklarowano jeszcze żadnych umiejętności.</p>
        } @else {
          <ul class="declared">
            @for (s of declared(); track s.skillId) {
              <li>
                <span class="declared__name">{{ s.name }}</span>
                <label class="declared__level">
                  <span class="sr">Poziom umiejętności {{ s.name }}</span>
                  <select [value]="s.declaredLevel" (change)="setLevel(s.skillId, $event)">
                    @for (l of levels; track l) { <option [value]="l" [selected]="l === s.declaredLevel">Poziom {{ l }}</option> }
                  </select>
                </label>
                <button type="button" class="remove" (click)="remove(s.skillId)" [attr.aria-label]="'Usuń umiejętność ' + s.name">Usuń</button>
              </li>
            }
          </ul>
        }

        @if (saveError(); as message) { <p class="err" role="alert">{{ message }}</p> }
        @if (saved()) { <p class="ok" role="status">Umiejętności zostały zapisane.</p> }

        <button type="button" class="btn btn--primary save" [disabled]="saving() || !dirty()" (click)="save()">
          {{ saving() ? 'Zapisywanie…' : 'Zapisz umiejętności' }}
        </button>
      </section>

      <section class="panel section" aria-labelledby="confirmed-title">
        <h2 id="confirmed-title">Umiejętności potwierdzone</h2>
        <p class="hint">
          Średnia z kryteriów przypisanych do umiejętności w ocenionych zadaniach. Nie możesz jej edytować.
        </p>

        @if (confirmed().length === 0) {
          <div class="empty empty--box">
            <p>Nie masz jeszcze potwierdzonych umiejętności.</p>
            <p>Pojawią się po ocenie zadania, którego kryteria są przypisane do umiejętności.</p>
            <a class="btn btn--primary" routerLink="/oferty">Przeglądaj oferty</a>
          </div>
        } @else {
          <ul class="confirmed">
            @for (s of confirmed(); track s.skillId) {
              <li class="confirmed__item">
                <div class="confirmed__head">
                  <div>
                    <strong>{{ s.name }}</strong>
                    <small>{{ s.category }}</small>
                  </div>
                  <p class="confirmed__score">{{ formatScore(s.averageScore ?? 0) }}%</p>
                </div>
                <div class="bar" role="meter" [attr.aria-label]="'Wynik umiejętności ' + s.name"
                  [attr.aria-valuenow]="s.averageScore" aria-valuemin="0" aria-valuemax="100">
                  <span [style.width.%]="barWidth(s.averageScore ?? 0)"></span>
                </div>
                <p class="confirmed__count">{{ taskCountLabel(s.evaluatedTasksCount) }}</p>
                <ul class="tasks">
                  @for (task of s.tasks; track task.taskId) {
                    <li>{{ task.title }} – {{ formatScore(task.score) }}%</li>
                  }
                </ul>
              </li>
            }
          </ul>
        }
      </section>
    }
  `,
  styleUrl: './profile-skills.scss',
})
export class ProfileSkills {
  private readonly users = inject(UsersService);
  private readonly dictionaries = inject(DictionariesService);

  protected readonly levels = LEVELS;

  /** Umiejętności studenta + słowniki w jednym zasobie (jeden stan ładowania / błędu). */
  protected readonly data = rxResource({
    stream: () =>
      forkJoin({
        mine: this.users.skills(),
        catalog: this.dictionaries.skills(),
        categories: this.dictionaries.categories(),
      }),
  });
  protected readonly errorText = computed(() => toUserMessage(this.data.error()));

  /** Lokalna, edytowalna kopia deklaracji; resetuje się po każdym wczytaniu z API. */
  protected readonly declared = linkedSignal<DeclaredSkill[]>(() =>
    (this.data.value()?.mine ?? [])
      .filter((s) => s.declaredLevel != null)
      .map((s) => ({ skillId: s.skillId, name: s.name, declaredLevel: s.declaredLevel as SkillLevel })),
  );

  protected readonly confirmed = computed(() =>
    (this.data.value()?.mine ?? []).filter((s) => s.evaluatedTasksCount > 0),
  );

  protected readonly dirty = computed(() => {
    const saved = (this.data.value()?.mine ?? []).filter((s) => s.declaredLevel != null);
    const now = this.declared();
    return (
      saved.length !== now.length ||
      now.some((d) => saved.find((s) => s.skillId === d.skillId)?.declaredLevel !== d.declaredLevel)
    );
  });

  /** Umiejętności z listy, których student jeszcze nie zadeklarował, pogrupowane wg kategorii. */
  protected readonly availableGroups = computed(() => {
    const value = this.data.value();
    if (!value) return [];
    const taken = new Set(this.declared().map((d) => d.skillId));
    return value.categories
      .map((c) => ({
        name: c.name,
        skills: value.catalog.filter((s) => s.categoryId === c.categoryId && !taken.has(s.skillId)),
      }))
      .filter((g) => g.skills.length > 0);
  });

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly saveError = signal<string | null>(null);

  protected add(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const skill = this.data.value()?.catalog.find((s) => s.skillId === select.value);
    select.value = '';
    if (!skill) return;
    this.declared.update((list) => [...list, { skillId: skill.skillId, name: skill.name, declaredLevel: 0 }]);
    this.touch();
  }

  protected remove(skillId: string): void {
    this.declared.update((list) => list.filter((s) => s.skillId !== skillId));
    this.touch();
  }

  protected setLevel(skillId: string, event: Event): void {
    const level = Number((event.target as HTMLSelectElement).value) as SkillLevel;
    this.declared.update((list) => list.map((s) => (s.skillId === skillId ? { ...s, declaredLevel: level } : s)));
    this.touch();
  }

  protected save(): void {
    this.saving.set(true);
    this.saveError.set(null);
    this.saved.set(false);
    this.users
      .saveSkills({ items: this.declared().map((s) => ({ skillId: s.skillId, declaredLevel: s.declaredLevel })) })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.saved.set(true);
          this.data.reload();
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.saveError.set(toUserMessage(err));
        },
      });
  }

  protected formatScore(value: number): string {
    return value.toLocaleString('pl-PL', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  protected barWidth(score: number): number {
    return Math.min(100, Math.max(0, score));
  }

  protected taskCountLabel(count: number): string {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (count === 1) return '1 ocenione zadanie';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ocenione zadania`;
    return `${count} ocenionych zadań`;
  }

  private touch(): void {
    this.saved.set(false);
    this.saveError.set(null);
  }
}

