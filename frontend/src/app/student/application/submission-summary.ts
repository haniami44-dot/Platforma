import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { formatDateTime, formatFileSize } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';

/** Wysłane zgłoszenie (tylko do odczytu): GET /api/applications/{id}/submission. */
@Component({
  selector: 'app-submission-summary',
  imports: [StateMessage],
  template: `
    @if (submission.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie zgłoszenia…" />
    } @else if (submission.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="submission.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (submission.value(); as s) {
      <section class="box">
        <h2>Twoje rozwiązanie</h2>
        <p class="meta">
          Wysłano: {{ formatDateTime(s.submittedAt) }}
          @if (s.isLate) { <span class="late">spóźnione</span> } @else { <span class="ontime">w terminie</span> }
        </p>
        @if (s.description) { <p class="text">{{ s.description }}</p> }
        @if (s.link) { <p><a [href]="s.link" target="_blank" rel="noopener noreferrer">{{ s.link }}</a></p> }
        @if (s.attachments.length > 0) {
          <ul>
            @for (file of s.attachments; track file.attachmentId) {
              <li>{{ file.fileName }} <small>({{ formatFileSize(file.fileSizeBytes) }})</small></li>
            }
          </ul>
        }
      </section>
    }
  `,
  styles: `
    h2 { margin: 0 0 6px; font-size: 18px; }
    .box { margin-top: 24px; }
    .meta { margin: 0 0 8px; color: var(--muted); font-size: 13px; }
    .text { white-space: pre-line; overflow-wrap: anywhere; }
    ul { margin: 0; padding-left: 20px; }
    a { overflow-wrap: anywhere; }
    .late, .ontime { margin-left: 6px; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; }
    .late { background: #fdecec; color: #9b1c1c; }
    .ontime { background: #dff5e6; color: #1d6b3a; }
  `,
})
export class SubmissionSummary {
  private readonly api = inject(ApplicationsService);
  readonly applicationId = input.required<string>();

  protected readonly submission = rxResource({
    params: () => this.applicationId(),
    stream: ({ params }) => this.api.submission(params),
  });
  protected readonly errorText = computed(() => toUserMessage(this.submission.error()));
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;
}
