import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { UsersService } from '../../core/api/users.service';
import { safeReturnUrl } from '../../core/auth/guards';
import { AuthService } from '../../core/auth/auth.service';
import { StateMessage } from '../../shared/state-message';

/**
 * Uzupełnianie profilu studenta (UserFlow 4.3): rola, dane podstawowe, zgody.
 * Zapis: PUT /api/students/me (pierwszy zapis ustawia typ profilu na Student).
 */
@Component({
  selector: 'app-profile-form-page',
  imports: [FormsModule, StateMessage],
  templateUrl: './profile-form-page.html',
  styleUrl: './profile-form-page.scss',
})
export class ProfileFormPage implements OnInit {
  private readonly users = inject(UsersService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly returnUrl = input<string>();

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly serverErrors = signal<Record<string, string[]>>({});

  protected readonly firstName = signal('');
  protected readonly lastName = signal('');
  protected readonly university = signal('');
  protected readonly fieldOfStudy = signal('');
  protected readonly termsAccepted = signal(false);

  protected readonly errors = computed(() => {
    const e: Record<string, string> = {};
    if (!this.firstName().trim()) e['firstName'] = 'Podaj imię.';
    if (!this.lastName().trim()) e['lastName'] = 'Podaj nazwisko.';
    if (!this.termsAccepted()) e['termsAccepted'] = 'Aby kontynuować, zaakceptuj warunki i zgody.';
    return e;
  });

  ngOnInit(): void {
    this.auth.ensureUser().subscribe((user) => {
      if (user) {
        this.firstName.set(user.firstName);
        this.lastName.set(user.lastName);
      }
      if (user?.profileType !== 'Student') {
        this.loading.set(false);
        return;
      }
      // Edycja istniejącego profilu: uzupełnij pozostałe pola.
      this.users.getStudent().subscribe({
        next: (s) => {
          this.university.set(s.university ?? '');
          this.fieldOfStudy.set(s.fieldOfStudy ?? '');
          this.termsAccepted.set(!!s.termsAcceptedAt);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
    });
  }

  /** Rolę pracodawcy można wybrać tylko wtedy, gdy konto nie ma jeszcze profilu studenta. */
  protected readonly canChooseEmployer = computed(() => this.auth.user()?.profileType !== 'Student');

  /** Wybór roli pracodawcy: dalej uzupełnia się profil firmy (panel pracodawcy). */
  protected chooseEmployer(): void {
    void this.router.navigate(['/panel/profil']);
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

    this.saving.set(true);
    this.users
      .saveStudent({
        firstName: this.firstName().trim(),
        lastName: this.lastName().trim(),
        university: this.university().trim() || null,
        fieldOfStudy: this.fieldOfStudy().trim() || null,
        termsAccepted: this.termsAccepted(),
      })
      .subscribe({
        next: () => {
          // Odśwież użytkownika (profileType / profileCompleted), potem wróć do zadania.
          this.auth.refreshUser().subscribe(() => {
            this.saving.set(false);
            void this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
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
