import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { ApplicationStatus } from '../../core/models/api.models';
import { formatDateTime } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';
import { StatusBadge } from '../../shared/status-badge';

/** „Moje rekrutacje”: GET /api/applications/me. Statusy i wyniki pochodzą z backendu. */
@Component({
  selector: 'app-my-applications-page',
  imports: [RouterLink, StateMessage, StatusBadge],
  template: `
    <h1>Moje rekrutacje</h1>

    @if (applications.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie zgłoszeń…" />
    } @else if (applications.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="applications.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (applications.value(); as list) {
      @if (list.items.length === 0) {
        <app-state-message kind="empty" text="Nie masz jeszcze żadnych zgłoszeń.">
          <a class="btn btn--primary" routerLink="/oferty">Przeglądaj oferty</a>
        </app-state-message>
      } @else {
        <ul class="list">
          @for (a of list.items; track a.applicationId) {
            <li class="card">
              <div class="card__main">
                <p class="kind kind--application">Zgłoszenie</p>
                <a class="card__title" [routerLink]="['/aplikacje', a.applicationId]">{{ a.taskTitle }}</a>
                <p class="card__meta">{{ a.offerTitle }} · {{ a.companyName }}</p>
                <p class="card__meta">{{ dateInfo(a.status, a) }}</p>
              </div>
              <div class="card__side">
                <app-status-badge [status]="a.status" />
                @if (a.evaluation; as ev) {
                  <span class="result" [class.result--fail]="!ev.isPassed">
                    {{ ev.percentageResult }}% · {{ ev.isPassed ? 'zaliczone' : 'niezaliczone' }}
                  </span>
                }
                @if (a.invitedToNextStage) { <span class="invited">Zaproszenie na obronę zadania na żywo</span> }
              </div>
            </li>
          }
        </ul>
      }
    }
  `,
  styles: `
    h1 { margin: 8px 0 16px; font-size: 26px; }
    .list { display: flex; flex-direction: column; gap: 14px; margin: 0; padding: 0; list-style: none; }
    .card { position: relative; display: flex; justify-content: space-between; gap: 16px; padding: 16px 20px; border-radius: 24px; border-left: 6px solid var(--navy); background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 8%); }
    .card:hover { box-shadow: 0 4px 14px rgb(0 0 0 / 14%); }
    .card__main { min-width: 0; }
    .card__title { color: inherit; font-size: 17px; font-weight: 700; text-decoration: none; }
    .card__title::after { content: ''; position: absolute; inset: 0; border-radius: 24px; }
    .card__meta { margin: 4px 0 0; color: var(--muted); font-size: 13px; }
    .card__side { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; text-align: right; }
    .result { font-size: 13px; font-weight: 700; color: #1d6b3a; }
    .result--fail { color: #9b1c1c; }
    .invited { font-size: 12px; color: #1f4f9e; font-weight: 600; }
    @media (max-width: 560px) { .card { flex-direction: column; } .card__side { align-items: flex-start; text-align: left; } }
  `,
})
export class MyApplicationsPage {
  private readonly api = inject(ApplicationsService);

  protected readonly applications = rxResource({ stream: () => this.api.mine() });
  protected readonly errorText = computed(() => toUserMessage(this.applications.error()));

  /** Najważniejsza data dla danego statusu. */
  protected dateInfo(status: ApplicationStatus, a: { appliedAt: string; startedAt: string | null; submittedAt: string | null }): string {
    switch (status) {
      case 'NotStarted': return `Zgłoszono: ${formatDateTime(a.appliedAt)}`;
      case 'InProgress': return `Rozpoczęto: ${formatDateTime(a.startedAt ?? a.appliedAt)}`;
      default: return `Wysłano: ${formatDateTime(a.submittedAt ?? a.appliedAt)}`;
    }
  }
}
