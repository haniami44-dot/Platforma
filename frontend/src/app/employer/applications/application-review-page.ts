import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { EmployerReviewService } from '../../core/api/employer-review.service';
import { formatDateTime } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';
import { StatusBadge } from '../../shared/status-badge';
import { EvaluationView } from '../../student/application/evaluation-view';
import { SubmissionSummary } from '../../student/application/submission-summary';
import { EvaluationForm } from './evaluation-form';
import { NextStageDecision } from './next-stage-decision';

/**
 * Szczegóły zgłoszenia studenta (/panel/zgloszenia/:applicationId): dane studenta, rozwiązanie,
 * a dla statusu SubmittedForReview - formularz oceny; dla ProcessFinished - zapisana ocena.
 * Dane z istniejących endpointów: GET /applications/{id}, /applications/{id}/submission,
 * /submissions/{id}/evaluation oraz GET /employers/me/applications (dane studenta).
 */
@Component({
  selector: 'app-application-review-page',
  imports: [RouterLink, StateMessage, StatusBadge, SubmissionSummary, EvaluationView, EvaluationForm, NextStageDecision],
  template: `
    <a class="back-link" routerLink="/panel/zgloszenia">← Wróć do listy zgłoszeń</a>

    @if (application.isLoading() && !application.hasValue()) {
      <app-state-message kind="loading" text="Ładowanie zgłoszenia…" />
    } @else if (application.error() && !application.hasValue()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="application.reload()">Spróbuj ponownie</button>
        <a class="btn" routerLink="/panel/zgloszenia">Wróć do listy</a>
      </app-state-message>
    } @else if (application.value(); as a) {
      <article class="panel">
        <header class="head">
          <div>
            <p class="kind kind--application">Zgłoszenie kandydata</p>
            @if (student.value(); as s) {
              <h1>{{ s.firstName }} {{ s.lastName }}</h1>
              <p class="meta"><a [href]="'mailto:' + s.email">{{ s.email }}</a></p>
            } @else {
              <h1>Zgłoszenie kandydata</h1>
              @if (!student.isLoading()) { <p class="meta">Dane kandydata są chwilowo niedostępne.</p> }
            }
          </div>
          <app-status-badge [status]="a.status" />
        </header>

        <p class="meta">
          Oferta: <strong>{{ a.offerTitle }}</strong> · Zadanie: <strong>{{ a.taskTitle }}</strong><br />
          Aplikacja: {{ formatDate(a.appliedAt) }}
          @if (a.startedAt) { · rozpoczęcie: {{ formatDate(a.startedAt) }} }
          @if (a.submittedAt) { · przesłanie: {{ formatDate(a.submittedAt) }} }
          @if (a.isLate) { <span class="late">spóźnione</span> }
        </p>

        <details class="task">
          <summary>Treść zadania i próg zaliczenia ({{ a.task.passThreshold }}%)</summary>
          @if (a.detailedDescription) { <p class="task__text">{{ a.detailedDescription }}</p> }
        </details>

        @if (savedNow()) {
          <p class="saved" role="status">Ocena została zapisana. Jest ostateczna i nie można jej zmienić.</p>
        }

        @switch (a.status) {
          @case ('SubmittedForReview') {
            <app-submission-summary [applicationId]="a.applicationId" heading="Rozwiązanie kandydata" [downloadable]="true" />
            <app-evaluation-form [application]="a" (evaluated)="onEvaluated()" />
          }
          @case ('ProcessFinished') {
            <app-submission-summary [applicationId]="a.applicationId" heading="Rozwiązanie kandydata" [downloadable]="true" />
            @if (a.submissionId; as submissionId) {
              <h2 class="section">Wystawiona ocena</h2>
              <app-evaluation-view [submissionId]="submissionId" [employerView]="true" />
            }
            <app-next-stage-decision [applicationId]="a.applicationId" [invited]="a.invitedToNextStage"
              (changed)="application.reload()" />
          }
          @default {
            <app-state-message kind="empty"
              [text]="a.status === 'InProgress' ? 'Kandydat realizuje zadanie. Rozwiązanie nie zostało jeszcze przesłane.' : 'Kandydat zaaplikował, ale nie rozpoczął jeszcze zadania.'" />
          }
        }
      </article>
    }
  `,
  styles: `
    .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    h1 { margin: 0; font-size: 24px; }
    .meta { margin: 4px 0 0; color: var(--muted); font-size: 13px; line-height: 1.6; }
    .late { margin-left: 6px; padding: 2px 8px; border-radius: 6px; background: #fdecec; color: #9b1c1c; font-size: 11px; font-weight: 700; }
    .task { margin-top: 14px; font-size: 14px; }
    .task summary { cursor: pointer; font-weight: 600; }
    .task__text { margin: 8px 0 0; white-space: pre-line; overflow-wrap: anywhere; }
    .saved { margin: 16px 0 0; padding: 12px 16px; border-radius: 14px; background: #dff5e6; color: #14532d; font-size: 14px; font-weight: 600; }
    .section { margin: 24px 0 0; font-size: 18px; }
  `,
})
export class ApplicationReviewPage {
  private readonly applications = inject(ApplicationsService);
  private readonly review = inject(EmployerReviewService);

  /** Parametr trasy /panel/zgloszenia/:applicationId. */
  readonly applicationId = input.required<string>();

  protected readonly application = rxResource({
    params: () => this.applicationId(),
    stream: ({ params }) => this.applications.get(params),
  });

  /**
   * Szczegóły aplikacji nie zawierają danych studenta (API_CONTRACT.md), więc bierzemy je z listy
   * GET /employers/me/applications zawężonej do oferty i statusu tej aplikacji.
   */
  protected readonly student = rxResource({
    params: () => {
      const a = this.application.value();
      return a ? { applicationId: a.applicationId, offerId: a.offerId, status: a.status } : undefined;
    },
    stream: ({ params }) =>
      this.review
        .applications({ offerId: params.offerId, status: params.status, pageSize: 50 })
        .pipe(map((page) => page.items.find((i) => i.applicationId === params.applicationId)?.student ?? null)),
  });

  protected readonly savedNow = signal(false);
  protected readonly errorText = computed(() => toUserMessage(this.application.error(), 'Nie znaleziono zgłoszenia.'));
  protected readonly formatDate = formatDateTime;

  protected onEvaluated(): void {
    this.savedNow.set(true);
    this.application.reload();
  }
}
