import { Component, computed, input } from '@angular/core';
import { ApplicationStatus } from '../core/models/api.models';
import { APPLICATION_STATUS_LABELS } from './labels';

/** Plakietka statusu aplikacji (statusy z backendu, etykiety po polsku). */
@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [class]="'badge status-' + status()">{{ label() }}</span>`,
  styles: `
    .badge { display: inline-block; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .status-NotStarted { background: #eceff3; color: #3b4350; }
    .status-InProgress { background: #fff3cd; color: #7a5a00; }
    .status-SubmittedForReview { background: #e3efff; color: #1f4f9e; }
    .status-ProcessFinished { background: #dff5e6; color: #1d6b3a; }
  `,
})
export class StatusBadge {
  readonly status = input.required<ApplicationStatus>();
  protected readonly label = computed(() => APPLICATION_STATUS_LABELS[this.status()]);
}
