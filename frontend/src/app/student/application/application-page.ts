import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { StateMessage } from '../../shared/state-message';
import { APPLICATION_STATUS_LABELS, formatDateTime, formatFileFormats, formatFileSize, formatMinutes } from '../../shared/labels';

/**
 * Ekran aplikacji /aplikacje/:applicationId. Teraz: „Zanim zaczniesz” (status NotStarted).
 * Rozpoczęcie zadania, realizacja, wysyłka i wynik dojdą w kolejnych etapach.
 */
@Component({
  selector: 'app-application-page',
  imports: [RouterLink, StateMessage],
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

  protected readonly statusLabels = APPLICATION_STATUS_LABELS;
  protected readonly formatMinutes = formatMinutes;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;
  protected readonly formatFileFormats = formatFileFormats;
}
