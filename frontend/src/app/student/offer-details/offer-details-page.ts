import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { OffersService } from '../../core/api/offers.service';
import { OffersQuery } from '../offers/offers-query';
import { CompanyMark } from '../../shared/company-mark';
import { StateMessage } from '../../shared/state-message';
import { environment } from '../../../environments/environment';
import { WORK_DIMENSION_LABELS, WORK_MODE_LABELS, formatMinutes } from '../../shared/labels';

/** Szczegóły oferty (ekran_oferta.png): dane oferty i jedno zadanie (relacja 1:1). */
@Component({
  selector: 'app-offer-details-page',
  imports: [RouterLink, StateMessage, CompanyMark],
  templateUrl: './offer-details-page.html',
  styleUrl: './offer-details-page.scss',
})
export class OfferDetailsPage {
  private readonly api = inject(OffersService);
  /** Filtry listy ofert - link „Wróć do ofert" je zachowuje. */
  protected readonly listQuery = inject(OffersQuery).params;

  /** Parametr trasy `oferty/:offerId` (withComponentInputBinding). */
  readonly offerId = input.required<string>();

  protected readonly offer = rxResource({
    params: () => this.offerId(),
    stream: ({ params }) => this.api.get(params),
  });

  protected readonly errorText = computed(() =>
    toUserMessage(this.offer.error(), 'Ta oferta nie istnieje lub nie jest już dostępna.'),
  );

  protected readonly modeLabels = WORK_MODE_LABELS;
  protected readonly dimensionLabels = WORK_DIMENSION_LABELS;
  protected readonly formatMinutes = formatMinutes;
  protected readonly logoSrc = computed(() => {
    const offer = this.offer.value();
    return offer?.employer.hasLogo ? `${environment.apiUrl}/offers/${offer.offerId}/logo` : null;
  });
}
