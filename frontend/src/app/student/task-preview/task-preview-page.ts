import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { OffersService } from '../../core/api/offers.service';
import { StateMessage } from '../../shared/state-message';
import { formatDateTime, formatFileFormats, formatFileSize, formatMinutes } from '../../shared/labels';

/**
 * Podgląd zadania przed aplikowaniem (ekran_zadanie.png).
 * Dane pochodzą z `taskPreview` oferty - pełna treść zadania (detailedDescription)
 * nie jest pobierana ani wyświetlana przed rozpoczęciem zadania.
 */
@Component({
  selector: 'app-task-preview-page',
  imports: [RouterLink, StateMessage],
  templateUrl: './task-preview-page.html',
  styleUrl: './task-preview-page.scss',
})
export class TaskPreviewPage {
  private readonly api = inject(OffersService);

  /** Parametr trasy `oferty/:offerId/zadanie`. */
  readonly offerId = input.required<string>();

  protected readonly offer = rxResource({
    params: () => this.offerId(),
    stream: ({ params }) => this.api.get(params),
  });

  protected readonly errorText = computed(() =>
    toUserMessage(this.offer.error(), 'Ta oferta nie istnieje lub nie jest już dostępna.'),
  );

  protected readonly formatMinutes = formatMinutes;
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;
  protected readonly formatFileFormats = formatFileFormats;

  /** Kryteria rubryki w kolejności wyświetlania. */
  protected readonly criteria = computed(() => {
    const task = this.offer.hasValue() ? this.offer.value().taskPreview : null;
    return [...(task?.rubricPreview ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  });
}
