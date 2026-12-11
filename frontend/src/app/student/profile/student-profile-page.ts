import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toUserMessage } from '../../core/api/api-error';
import { UsersService } from '../../core/api/users.service';
import { AuthService } from '../../core/auth/auth.service';
import { StateMessage } from '../../shared/state-message';
import { ProfileSkills } from './profile-skills';

/**
 * Profil studenta (UserFlow 2.1): dane podstawowe (GET/PUT /api/students/me)
 * oraz „Moje umiejętności” (osobny komponent).
 */
@Component({
  selector: 'app-student-profile-page',
  imports: [FormsModule, StateMessage, ProfileSkills],
  template: `
    <h1>Mój profil</h1>

    <form class="panel section" (ngSubmit)="save()" novalidate aria-labelledby="personal-title">
      <h2 id="personal-title">Dane podstawowe</h2>

      @if (loading()) {
        <app-state-message kind="loading" text="Ładowanie profilu…" />
      } @else if (loadError()) {
        <app-state-message kind="error" [text]="loadError()!">
          <button type="button" class="btn btn--primary" (click)="load()">Spróbuj ponownie</button>
        </app-state-message>
      } @else {
        <p class="hint">Adres e-mail pochodzi z konta Microsoft: <strong>{{ email() }}</strong></p>
        <div class="grid">
          <label class="field">
            <span>Imię *</span>
            <input name="firstName" autocomplete="given-name" [ngModel]="firstName()" (ngModelChange)="edit(firstName, $event)" />
            @if (fieldError('firstName'); as e) { <em class="err">{{ e }}</em> }
          </label>
          <label class="field">
            <span>Nazwisko *</span>
            <input name="lastName" autocomplete="family-name" [ngModel]="lastName()" (ngModelChange)="edit(lastName, $event)" />
            @if (fieldError('lastName'); as e) { <em class="err">{{ e }}</em> }
          </label>
          <label class="field">
            <span>Uczelnia</span>
            <input name="university" [ngModel]="university()" (ngModelChange)="edit(university, $event)" />
          </label>
          <label class="field">
            <span>Kierunek studiów</span>
            <input name="fieldOfStudy" [ngModel]="fieldOfStudy()" (ngModelChange)="edit(fieldOfStudy, $event)" />
          </label>
        </div>

        @if (formError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }
        @if (saved()) { <p class="msg msg--ok" role="status">Dane zostały zapisane.</p> }

        <button type="submit" class="btn btn--primary save" [disabled]="saving()">
          {{ saving() ? 'Zapisywanie…' : 'Zapisz dane' }}
        </button>
      }
    </form>

    <app-profile-skills />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 20px; max-width: 760px; margin: 0 auto; }
    h1 { margin: 8px 0 0; font-size: 26px; }
    h2 { margin: 0; font-size: 18px; }
    .section { display: flex; flex-direction: column; gap: 14px; }
    .hint { margin: 0; color: var(--muted); font-size: 13px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; }
    .field input { padding: 9px 12px; border: 2px solid var(--blue); border-radius: 10px; font: inherit; font-weight: 400; }
    .err { color: #9b1c1c; font-size: 12px; font-style: normal; }
    .msg { margin: 0; padding: 10px 14px; border-radius: 12px; font-size: 13px; }
    .msg--err { background: #fdecec; color: #9b1c1c; }
    .msg--ok { background: #e6f6ec; color: #1d6b3a; }
    .save { align-self: flex-start; padding: 10px 24px; }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class StudentProfilePage implements OnInit {
  private readonly users = inject(UsersService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly email = signal('');
  protected readonly firstName = signal('');
  protected readonly lastName = signal('');
  protected readonly university = signal('');
  protected readonly fieldOfStudy = signal('');

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (!this.firstName().trim()) e['firstName'] = 'Podaj imię.';
    if (!this.lastName().trim()) e['lastName'] = 'Podaj nazwisko.';
    return e;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.users.getStudent().subscribe({
      next: (s) => {
        this.email.set(s.email);
        this.firstName.set(s.firstName);
        this.lastName.set(s.lastName);
        this.university.set(s.university ?? '');
        this.fieldOfStudy.set(s.fieldOfStudy ?? '');
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(toUserMessage(err));
        this.loading.set(false);
      },
    });
  }

  protected edit(field: { set(value: string): void }, value: string): void {
    field.set(value);
    this.saved.set(false);
  }

  protected fieldError(field: string): string | null {
    if (!this.submitted()) return null;
    return this.errors()[field] ?? this.serverErrors()[field]?.[0] ?? null;
  }

  protected save(): void {
    this.submitted.set(true);
    this.saved.set(false);
    this.formError.set(null);
    this.serverErrors.set({});
    if (Object.keys(this.errors()).length > 0) return;

    this.saving.set(true);
    this.users
      .saveStudent({
        firstName: this.firstName().trim(),
        lastName: this.lastName().trim(),
        university: this.university().trim() || null,
        fieldOfStudy: this.fieldOfStudy().trim() || null,
        // Ekran jest dostępny tylko z kompletnym profilem, więc zgody zostały już udzielone.
        termsAccepted: true,
      })
      .subscribe({
        next: () => {
          // Odśwież dane w nagłówku (imię i nazwisko).
          this.auth.refreshUser().subscribe(() => {
            this.saving.set(false);
            this.saved.set(true);
          });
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
