import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { formatDateTime, formatFileFormats, formatFileSize, formatMinutes } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';
import { StatusBadge } from '../../shared/status-badge';
import { EvaluationView } from './evaluation-view';
import { SubmissionForm } from './submission-form';
import { SubmissionSummary } from './submission-summary';

/** Jak często odświeżamy aplikację, gdy czekamy na ocenę pracodawcy. */
const POLL_MS = 5000;

/**
 * Ekran aplikacji /aplikacje/:applicationId - widok zależny od statusu z backendu:
 * NotStarted (Zanim zaczniesz) → InProgress (realizacja) → SubmittedForReview (oczekiwanie)
 * → ProcessFinished (wynik i feedback).
 */
@Component({
  selector: 'app-application-page',
  imports: [RouterLink, StateMessage, StatusBadge, SubmissionForm, SubmissionSummary, EvaluationView],
  templateUrl: './application-page.html',
  styleUrl: './application-page.scss',
})
export class ApplicationPage {
  private readonly api = inject(ApplicationsService);

  readonly applicationId = input.required<string>();

  protected readonly application = rxResource({
    params: () => this.applicationId(),
    stream: ({ params }) => this.api.get(params),
  });

  protected readonly errorText = computed(() =>
    toUserMessage(this.application.error(), 'Nie znaleziono tej aplikacji.'),
  );

  protected readonly starting = signal(false);
  protected readonly startError = signal<string | null>(null);

  protected readonly formatMinutes = formatMinutes;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;
  protected readonly formatFileFormats = formatFileFormats;

  constructor() {
    // Czekamy na ocenę: odświeżamy status, aż pracodawca (w mocku: timer) wystawi ocenę.
    effect((onCleanup) => {
      if (this.application.hasValue() && this.application.value().status === 'SubmittedForReview') {
        const timer = setInterval(() => this.application.reload(), POLL_MS);
        onCleanup(() => clearInterval(timer));
      }
    });
  }

  /** „Rozpocznij”: backend uruchamia odliczanie i udostępnia pełną treść zadania. */
  protected start(): void {
    this.starting.set(true);
    this.startError.set(null);
    this.api.start(this.applicationId()).subscribe({
      next: () => {
        this.starting.set(false);
        this.application.reload();
      },
      error: (err: unknown) => {
        this.starting.set(false);
        this.startError.set(toUserMessage(err));
        this.application.reload(); // np. zadanie zostało już rozpoczęte - pokaż aktualny stan
      },
    });
  }
}
