import { Component, computed, input } from '@angular/core';
import { OfferStatus } from '../core/models/api.models';
import { OFFER_STATUS_LABELS } from './labels';

/** Plakietka statusu oferty (Draft / Open / Closed) w panelu pracodawcy. */
@Component({
  selector: 'app-offer-status-badge',
  template: `<span class="badge" [class]="'badge offer-' + status()">{{ label() }}</span>`,
  styles: `
    .badge { display: inline-block; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .offer-Draft { background: #eceff3; color: #3b4350; }
    .offer-Open { background: #dff5e6; color: #1d6b3a; }
    .offer-Closed { background: #fdecec; color: #9b1c1c; }
  `,
})
export class OfferStatusBadge {
  readonly status = input.required<OfferStatus>();
  protected readonly label = computed(() => OFFER_STATUS_LABELS[this.status()]);
}
