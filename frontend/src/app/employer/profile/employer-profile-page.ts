import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { EmployersService } from '../../core/api/employers.service';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/guards';
import { StateMessage } from '../../shared/state-message';

/**
 * Profil firmy: GET/PUT /api/employers/me.
 * Brak profilu (404) = pierwsze uzupełnienie po wyborze roli pracodawcy; potem wracamy do panelu.
 * `isApproved` jest tylko do odczytu (w MVP zatwierdza je backend).
 */
@Component({
  selector: 'app-employer-profile-page',
  imports: [FormsModule, RouterLink, StateMessage],
  template: `
    @if (!isNew()) { <a class="back-link" routerLink="/panel">← Wróć do panelu</a> }

    @if (loading()) {
      <app-state-message kind="loading" text="Ładowanie profilu firmy…" />
    } @else if (loadError()) {
      <app-state-message kind="error" [text]="loadError()!">
        <button type="button" class="btn btn--primary" (click)="load()">Spróbuj ponownie</button>
      </app-state-message>
    } @else {
      <form class="panel form" (ngSubmit)="save()" novalidate>
        <h1>{{ isNew() ? 'Uzupełnij profil firmy' : 'Profil firmy' }}</h1>
        @if (isNew()) {
          <p class="lead">Podaj dane firmy i rekrutera, aby korzystać z panelu pracodawcy.</p>
          <!-- Rola nie jest jeszcze zapisana, więc można wrócić do profilu studenta. -->
          <fieldset class="roles">
            <legend>Jak chcesz korzystać z platformy?</legend>
            <label class="role">
              <input type="radio" name="role" (change)="chooseStudent()" /> Kandydat
            </label>
            <label class="role role--active">
              <input type="radio" name="role" checked /> Pracodawca
            </label>
          </fieldset>
        } @else {
          <p class="approval" [class.approval--ok]="isApproved()">
            {{ isApproved() ? 'Konto zatwierdzone: możesz publikować oferty.' : 'Konto czeka na zatwierdzenie. Publikowanie ofert będzie możliwe po zatwierdzeniu.' }}
          </p>
        }

        <h2>Firma</h2>
        <label class="field">
          <span>Nazwa firmy *</span>
          <input name="companyName" autocomplete="organization" [ngModel]="companyName()" (ngModelChange)="edit(companyName, $event)" />
          @if (fieldError('companyName'); as e) { <em class="err">{{ e }}</em> }
        </label>
        <label class="field">
          <span>Branża</span>
          <input name="industry" [ngModel]="industry()" (ngModelChange)="edit(industry, $event)" />
        </label>
        <label class="field">
          <span>Opis firmy</span>
          <textarea name="companyDescription" rows="4" [ngModel]="companyDescription()" (ngModelChange)="edit(companyDescription, $event)"></textarea>
        </label>

        @if (!isNew()) {
          <section class="logo">
            <h2>Logo firmy</h2>
            <p class="hint">PNG, JPG lub WebP, maksymalnie 1 MB. Logo widać przy „Wyloguj”, gdy jesteś zalogowany jako rekruter.</p>
            @if (companyLogo(); as src) {
              <img class="logo__img" [src]="src" alt="Logo firmy" />
            }
            <input type="file" accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" (change)="onLogo($event)" />
            @if (logoBusy()) { <p class="hint">Zapisywanie logo…</p> }
            @if (hasLogo()) {
              <button type="button" class="btn" (click)="removeLogo()" [disabled]="logoBusy()">Usuń logo</button>
            }
            @if (logoError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }
          </section>
        }

        <h2>Rekruter</h2>
        <div class="grid">
          <label class="field">
            <span>Imię *</span>
            <input name="recruiterFirstName" autocomplete="given-name" [ngModel]="recruiterFirstName()" (ngModelChange)="edit(recruiterFirstName, $event)" />
            @if (fieldError('recruiterFirstName'); as e) { <em class="err">{{ e }}</em> }
          </label>
          <label class="field">
            <span>Nazwisko *</span>
            <input name="recruiterLastName" autocomplete="family-name" [ngModel]="recruiterLastName()" (ngModelChange)="edit(recruiterLastName, $event)" />
            @if (fieldError('recruiterLastName'); as e) { <em class="err">{{ e }}</em> }
          </label>
        </div>
        @if (email()) { <p class="hint">Adres e-mail konta: <strong>{{ email() }}</strong></p> }

        @if (formError(); as message) { <p class="msg msg--err" role="alert">{{ message }}</p> }
        @if (saved()) { <p class="msg msg--ok" role="status">Dane firmy zostały zapisane.</p> }

        <button type="submit" class="btn btn--primary save" [disabled]="saving()">
          {{ saving() ? 'Zapisywanie…' : isNew() ? 'Zapisz i przejdź do panelu' : 'Zapisz zmiany' }}
        </button>
      </form>
    }
  `,
  styles: `
    .form { max-width: 640px; margin: 16px auto; display: flex; flex-direction: column; gap: 14px; }
    h1 { margin: 0; font-size: 24px; }
    h2 { margin: 8px 0 0; font-size: 16px; }
    .roles { display: flex; flex-wrap: wrap; gap: 12px; margin: 0; padding: 0; border: 0; }
    .roles legend { margin-bottom: 8px; padding: 0; font-size: 13px; font-weight: 600; }
    .role { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border: 2px solid var(--blue); border-radius: 12px; font-size: 14px; cursor: pointer; }
    .role--active { background: #eef5ff; font-weight: 600; }
    .lead, .hint { margin: 0; color: var(--muted); font-size: 13px; }
    .approval { margin: 0; padding: 10px 14px; border-radius: 12px; background: #fff3cd; color: #7a5a00; font-size: 13px; }
    .approval--ok { background: #e6f6ec; color: #1d6b3a; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; }
    .field input, .field textarea { padding: 9px 12px; border: 2px solid var(--blue); border-radius: 10px; font: inherit; font-weight: 400; }
    .err { color: #9b1c1c; font-size: 12px; font-style: normal; }
    .msg { margin: 0; padding: 10px 14px; border-radius: 12px; font-size: 13px; }
    .msg--err { background: #fdecec; color: #9b1c1c; }
    .msg--ok { background: #e6f6ec; color: #1d6b3a; }
    .logo { display: flex; flex-direction: column; align-items: flex-start; gap: 8px; }
    .logo__img { width: 72px; height: 72px; object-fit: cover; border-radius: 12px; border: 2px solid var(--blue); }
    .save { align-self: flex-start; padding: 10px 24px; }
    @media (max-width: 560px) { .grid { grid-template-columns: 1fr; } }
  `,
})
export class EmployerProfilePage implements OnInit {
  private readonly api = inject(EmployersService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  /** true, gdy pracodawca nie ma jeszcze profilu firmy (GET zwrócił 404). */
  protected readonly isNew = signal(false);
  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly email = signal('');
  protected readonly isApproved = signal(false);
  protected readonly companyName = signal('');
  protected readonly industry = signal('');
  protected readonly companyDescription = signal('');
  protected readonly recruiterFirstName = signal('');
  protected readonly recruiterLastName = signal('');
  protected readonly hasLogo = signal(false);
  protected readonly logoBusy = signal(false);
  protected readonly logoError = signal<string | null>(null);
  protected readonly companyLogo = this.api.logoUrl;

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (!this.companyName().trim()) e['companyName'] = 'Podaj nazwę firmy.';
    if (!this.recruiterFirstName().trim()) e['recruiterFirstName'] = 'Podaj imię.';
    if (!this.recruiterLastName().trim()) e['recruiterLastName'] = 'Podaj nazwisko.';
    return e;
  });

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.profile().subscribe({
      next: (p) => {
        this.isNew.set(false);
        this.email.set(p.email);
        this.isApproved.set(p.isApproved);
        this.companyName.set(p.companyName);
        this.industry.set(p.industry ?? '');
        this.companyDescription.set(p.companyDescription ?? '');
        this.recruiterFirstName.set(p.recruiterFirstName);
        this.recruiterLastName.set(p.recruiterLastName);
        this.hasLogo.set(p.hasLogo);
        if (p.hasLogo) this.api.refreshLogo().subscribe();
        this.loading.set(false);
      },
      error: (err: unknown) => {
        if (err instanceof HttpErrorResponse && err.status === 404) {
          // Pierwsze uzupełnienie: podpowiedz dane rekrutera z konta.
          this.auth.ensureUser().subscribe((user) => {
            this.isNew.set(true);
            this.email.set(user?.email ?? '');
            this.recruiterFirstName.set(user?.firstName ?? '');
            this.recruiterLastName.set(user?.lastName ?? '');
            this.loading.set(false);
          });
          return;
        }
        this.loadError.set(toUserMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** Wybór roli studenta (tylko przed zapisem profilu firmy): wracamy do formularza profilu studenta. */
  protected chooseStudent(): void {
    void this.router.navigate(['/profil/uzupelnij']);
  }

  protected edit(field: { set(value: string): void }, value: string): void {
    field.set(value);
    this.saved.set(false);
  }

  protected fieldError(field: string): string | null {
    if (!this.submitted()) return null;
    return this.errors()[field] ?? this.serverErrors()[field]?.[0] ?? null;
  }

  protected onLogo(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.logoError.set(null);
    if (file.size > 1024 * 1024) {
      this.logoError.set('Plik jest zbyt duży. Maksymalnie 1 MB.');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const knownType = file.type === 'image/png' || file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/webp';
    const knownExtension = extension === 'png' || extension === 'jpg' || extension === 'jpeg' || extension === 'webp';
    if (!knownType && !knownExtension) {
      this.logoError.set('Dozwolone formaty to PNG, JPG i WebP.');
      return;
    }
    this.logoBusy.set(true);
    this.api.uploadLogo(file).subscribe({
      next: () => {
        this.hasLogo.set(true);
        this.api.refreshLogo().subscribe((visible) => {
          this.logoBusy.set(false);
          if (!visible) this.logoError.set('Logo zostało wysłane, ale nie udało się go odczytać. Odśwież stronę.');
        });
      },
      error: (err: unknown) => {
        this.logoBusy.set(false);
        const message = err instanceof HttpErrorResponse && typeof err.error?.message === 'string' ? err.error.message : '';
        this.logoError.set(message || toUserMessage(err));
      },
    });
  }

  protected removeLogo(): void {
    this.logoBusy.set(true);
    this.logoError.set(null);
    this.api.deleteLogo().subscribe({
      next: () => {
        this.logoBusy.set(false);
        this.hasLogo.set(false);
        this.api.clearLogo();
      },
      error: (err: unknown) => {
        this.logoBusy.set(false);
        this.logoError.set(toUserMessage(err));
      },
    });
  }

  protected save(): void {
    this.submitted.set(true);
    this.saved.set(false);
    this.formError.set(null);
    this.serverErrors.set({});
    if (Object.keys(this.errors()).length > 0) return;

    const wasNew = this.isNew();
    this.saving.set(true);
    this.api
      .saveProfile({
        companyName: this.companyName().trim(),
        companyDescription: this.companyDescription().trim() || null,
        industry: this.industry().trim() || null,
        recruiterFirstName: this.recruiterFirstName().trim(),
        recruiterLastName: this.recruiterLastName().trim(),
      })
      .subscribe({
        next: (p) => {
          this.isApproved.set(p.isApproved);
          // Odśwież konto (profileType / profileCompleted), potem panel albo komunikat o zapisie.
          this.auth.refreshUser().subscribe(() => {
            this.saving.set(false);
            if (wasNew) {
              void this.router.navigateByUrl(safeReturnUrl(this.returnUrl(), '/panel'));
            } else {
              this.saved.set(true);
            }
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
