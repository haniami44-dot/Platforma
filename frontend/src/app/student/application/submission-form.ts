import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { ApplicationDetailDto, TaskMaterialDto } from '../../core/models/api.models';
import { formatCountdown, formatFileFormats, formatFileSize } from '../../shared/labels';
import { hasProblems, validateSubmission } from './submission-validation';

/**
 * Realizacja zadania (status InProgress): pełna treść, licznik czasu i wysyłka rozwiązania.
 * Licznik tylko prezentuje czas - zegarem rządzi backend (endsAt, isLate).
 */
@Component({
  selector: 'app-submission-form',
  imports: [FormsModule],
  templateUrl: './submission-form.html',
  styleUrl: './submission-form.scss',
})
export class SubmissionForm {
  private readonly api = inject(ApplicationsService);

  readonly application = input.required<ApplicationDetailDto>();
  /** Zgłoszenie zostało przyjęte przez backend (rodzic odświeża aplikację). */
  readonly submitted = output<void>();

  // ---- Licznik ----
  private readonly now = signal(Date.now());
  protected readonly remainingMs = computed(() => Date.parse(this.application().endsAt ?? '') - this.now());
  protected readonly overtime = computed(() => this.remainingMs() <= 0);
  protected readonly countdown = computed(() => formatCountdown(this.remainingMs()));
  protected readonly lowTime = computed(() => !this.overtime() && this.remainingMs() < 5 * 60_000);

  // ---- Formularz ----
  protected readonly description = signal('');
  protected readonly link = signal('');
  protected readonly files = signal<File[]>([]);
  protected readonly attempted = signal(false);
  protected readonly confirming = signal(false);
  protected readonly sending = signal(false);
  protected readonly serverError = signal<string | null>(null);

  protected readonly rules = computed(() => this.application().task);
  protected readonly problems = computed(() =>
    validateSubmission({ description: this.description(), link: this.link(), files: this.files() }, this.rules()),
  );
  protected readonly formats = computed(() => formatFileFormats(this.rules().responseFormat));
  protected readonly maxSize = computed(() => formatFileSize(this.rules().maxFileSizeBytes));
  protected readonly acceptAttr = computed(() => this.rules().responseFormat.map((f) => '.' + f).join(','));

  constructor() {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected addFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.files.update((current) => [...current, ...Array.from(input.files ?? [])]);
    input.value = ''; // pozwala wybrać ten sam plik ponownie
  }

  protected removeFile(index: number): void {
    this.files.update((current) => current.filter((_, i) => i !== index));
  }

  protected size(file: File): string {
    return formatFileSize(file.size);
  }

  protected sizeOf(bytes: number): string {
    return formatFileSize(bytes);
  }

  protected downloadMaterial(file: TaskMaterialDto): void {
    this.api.downloadMaterial(this.application().applicationId, file).subscribe({
      error: (err: unknown) => this.serverError.set(toUserMessage(err, 'Nie udało się pobrać materiału.')),
    });
  }

  /** Krok 1: sprawdź poprawność i poproś o potwierdzenie (po wysłaniu nie ma edycji). */
  protected review(): void {
    this.attempted.set(true);
    this.serverError.set(null);
    if (!hasProblems(this.problems())) this.confirming.set(true);
  }

  /** Krok 2: wyślij (POST .../submission, multipart/form-data). */
  protected send(): void {
    const form = new FormData();
    if (this.description().trim()) form.append('description', this.description().trim());
    if (this.link().trim()) form.append('link', this.link().trim());
    for (const file of this.files()) form.append('files', file, file.name);

    this.sending.set(true);
    this.api.submit(this.application().applicationId, form).subscribe({
      next: () => {
        this.sending.set(false);
        this.submitted.emit();
      },
      error: (err: unknown) => {
        this.sending.set(false);
        this.confirming.set(false);
        const code = err instanceof HttpErrorResponse ? (err.error?.code as string | undefined) : undefined;
        if (code === 'SUBMISSION_ALREADY_EXISTS' || code === 'INVALID_APPLICATION_STATE') {
          this.submitted.emit(); // stan zmienił się po stronie serwera - odśwież widok
          return;
        }
        const fileName = err instanceof HttpErrorResponse ? (err.error?.details?.fileName as string | undefined) : undefined;
        this.serverError.set(fileName ? `${fileName}: ${toUserMessage(err)}` : toUserMessage(err));
      },
    });
  }
}
