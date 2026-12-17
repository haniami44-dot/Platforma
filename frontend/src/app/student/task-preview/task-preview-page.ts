import { NgTemplateOutlet } from '@angular/common';
import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { OffersService } from '../../core/api/offers.service';
import { AuthService } from '../../core/auth/auth.service';
import { ApplicationStatus } from '../../core/models/api.models';
import { LevelHint } from '../../shared/level-hint';
import { StateMessage } from '../../shared/state-message';
import { OffersQuery } from '../offers/offers-query';
import { formatDateTime, formatFileFormats, formatFileSize, formatMinutes } from '../../shared/labels';

/**
 * Podgląd zadania przed aplikowaniem (ekran_zadanie.png).
 * Dane pochodzą z `taskPreview` oferty - pełna treść zadania (detailedDescription)
 * nie jest pobierana ani wyświetlana przed rozpoczęciem zadania.
 */
@Component({
  selector: 'app-task-preview-page',
  imports: [NgTemplateOutlet, RouterLink, StateMessage, LevelHint],
  templateUrl: './task-preview-page.html',
  styleUrl: './task-preview-page.scss',
})
export class TaskPreviewPage {
  private readonly api = inject(OffersService);
  private readonly applicationsApi = inject(ApplicationsService);
  private readonly auth = inject(AuthService);
  /** Filtry listy ofert - link „Wróć do ofert" je zachowuje. */
  protected readonly listQuery = inject(OffersQuery).params;

  /** Konto pracodawcy nie aplikuje na zadania - przycisk „Aplikuj" jest dla niego nieaktywny. */
  protected readonly isEmployer = computed(() => this.auth.user()?.profileType === 'Employer');

  /** Parametr trasy `oferty/:offerId/zadanie`. */
  readonly offerId = input.required<string>();

  protected readonly offer = rxResource({
    params: () => this.offerId(),
    stream: ({ params }) => this.api.get(params),
  });

  protected readonly errorText = computed(() =>
    toUserMessage(this.offer.error(), 'Ta oferta nie istnieje lub nie jest już dostępna.'),
  );

  /**
   * Aplikacje zalogowanego studenta (GET /api/applications/me) - na ich podstawie ustalamy
   * stan przycisku. Błąd pobierania ignorujemy: wtedy działa domyślny przycisk „Aplikuj”.
   */
  private readonly myApplications = rxResource({
    params: () => (this.auth.isLoggedIn() && !this.isEmployer() ? true : undefined),
    stream: () => this.applicationsApi.mine(),
  });

  /** Istniejąca aplikacja studenta na to zadanie (jeśli jest). */
  protected readonly existing = computed(() => {
    if (!this.myApplications.hasValue()) return null;
    return this.myApplications.value().items.find((a) => a.offerId === this.offerId()) ?? null;
  });

  protected readonly existingLabels: Record<ApplicationStatus, string> = {
    NotStarted: 'Kontynuuj zadanie',
    InProgress: 'Wróć do zadania',
    SubmittedForReview: 'Zobacz zgłoszenie',
    ProcessFinished: 'Zobacz wynik',
  };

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
