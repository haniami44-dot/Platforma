import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { EmployerReviewService } from '../../core/api/employer-review.service';
import { AttachmentDto } from '../../core/models/api.models';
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
        <h2>{{ heading() }}</h2>
        <p class="meta">
          Wysłano: {{ formatDateTime(s.submittedAt) }}
          @if (s.isLate) { <span class="late">spóźnione</span> } @else { <span class="ontime">w terminie</span> }
        </p>
        @if (s.description) { <p class="text">{{ s.description }}</p> }
        @if (s.link) { <p><a [href]="s.link" target="_blank" rel="noopener noreferrer">{{ s.link }}</a></p> }
        @if (s.attachments.length > 0) {
          <ul>
            @for (file of s.attachments; track file.attachmentId) {
              <li>
                @if (downloadable()) {
                  <button type="button" class="file" (click)="download(s.submissionId, file)">{{ file.fileName }}</button>
                } @else {
                  {{ file.fileName }}
                }
                <small>({{ formatFileSize(file.fileSizeBytes) }})</small>
              </li>
            }
          </ul>
          @if (downloadError()) { <p class="error" role="alert">{{ downloadError() }}</p> }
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
    .file { padding: 0; border: 0; background: none; color: var(--blue); font: inherit; text-decoration: underline; cursor: pointer; }
    .file + small { margin-left: 4px; }
    .error { margin: 8px 0 0; color: #9b1c1c; font-size: 13px; }
    .late, .ontime { margin-left: 6px; padding: 2px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; }
    .late { background: #fdecec; color: #9b1c1c; }
    .ontime { background: #dff5e6; color: #1d6b3a; }
  `,
})
export class SubmissionSummary {
  private readonly api = inject(ApplicationsService);
  private readonly review = inject(EmployerReviewService);
  readonly applicationId = input.required<string>();
  readonly heading = input('Twoje rozwiązanie');
  /** Widok pracodawcy: nazwy plików pobierają plik (żądanie z tokenem). */
  readonly downloadable = input(false);
  protected readonly downloadError = signal<string | null>(null);

  protected download(submissionId: string, file: AttachmentDto): void {
    this.downloadError.set(null);
    this.review.downloadAttachment(submissionId, file).subscribe({
      error: () => this.downloadError.set('Nie udało się pobrać pliku. Spróbuj ponownie.'),
    });
  }

  protected readonly submission = rxResource({
    params: () => this.applicationId(),
    stream: ({ params }) => this.api.submission(params),
  });
  protected readonly errorText = computed(() => toUserMessage(this.submission.error()));
  protected readonly formatDateTime = formatDateTime;
  protected readonly formatFileSize = formatFileSize;
}
