import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { toUserMessage } from '../../core/api/api-error';
import { EmployerReviewService } from '../../core/api/employer-review.service';
import { EmployersService } from '../../core/api/employers.service';
import { ApplicationSort, ApplicationStatus, EmployerApplicationDto } from '../../core/models/api.models';
import { formatDateTime, formatMinutes } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';

const PAGE_SIZE = 10;

type StatusFilter = '' | ApplicationStatus;

/**
 * Lista zgłoszeń studentów do ofert pracodawcy (GET /api/employers/me/applications).
 * Filtry i sortowanie są w adresie URL: ?offerId=…&status=…&sort=…&direction=…&page=…
 */
@Component({
  selector: 'app-employer-applications-page',
  imports: [RouterLink, StateMessage],
  template: `
    <header class="head">
      <h1>Zgłoszenia kandydatów</h1>
    </header>

    <div class="filters">
      <label class="filters__offer">
        <span>Filtruj według oferty</span>
        <select [value]="offerId() ?? ''" (change)="setOffer($event)">
          <option value="">Wszystkie oferty</option>
          @for (o of offerOptions(); track o.offerId) {
            <option [value]="o.offerId" [selected]="o.offerId === offerId()">{{ o.title }}</option>
          }
        </select>
      </label>
      <div class="sort">
        <label>
          Sortowanie
          <select [value]="sortKey()" (change)="setSort($event)" aria-label="Kryterium sortowania">
            @for (option of sortOptions; track option.value) {
              <option [value]="option.value">{{ option.label }}</option>
            }
          </select>
        </label>
        <button type="button" class="btn" (click)="toggleDirection()">{{ directionLabel() }}</button>
      </div>
      <div class="tabs" role="group" aria-label="Filtr statusu zgłoszenia">
        @for (tab of tabs; track tab.value) {
          <button type="button" class="tab" [class.tab--active]="statusFilter() === tab.value"
            [attr.aria-pressed]="statusFilter() === tab.value" (click)="setStatus(tab.value)">{{ tab.label }}</button>
        }
      </div>
    </div>

    @if (applications.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie zgłoszeń…" />
    } @else if (applications.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="applications.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (applications.value(); as list) {
      @if (list.items.length === 0) {
        <app-state-message kind="empty"
          [text]="hasFilters() ? 'Brak zgłoszeń dla wybranych filtrów.' : 'Nie ma jeszcze żadnych zgłoszeń do Twoich ofert.'">
          @if (hasFilters()) {
            <button type="button" class="btn" (click)="clearFilters()">Wyczyść filtry</button>
          }
        </app-state-message>
      } @else {
        <ul class="list">
          @for (a of list.items; track a.applicationId) {
            <li class="card" [class.card--review]="a.status === 'SubmittedForReview'" [class.card--done]="a.status === 'ProcessFinished'" [class.card--progress]="a.status === 'InProgress'">
              <div class="card__top">
                <div>
                  <p class="kind kind--application">Zgłoszenie</p>
                  <a class="card__title" [routerLink]="['/panel/zgloszenia', a.applicationId]">
                    {{ a.student.firstName }} {{ a.student.lastName }}
                  </a>
                </div>
                <span class="badge" [class]="'badge status-' + a.status">{{ statusLabel(a) }}</span>
              </div>
              <p class="card__meta">{{ a.student.email }}</p>
              <p class="card__meta">Oferta: <strong>{{ a.offerTitle }}</strong> · Zadanie: {{ a.taskTitle }}</p>
              <ul class="dates">
                <li>Aplikacja: {{ formatDate(a.appliedAt) }}</li>
                @if (a.submittedAt) {
                  <li>
                    Przesłano: {{ formatDate(a.submittedAt) }}
                    @if (a.isLate) { <span class="late">spóźnione</span> }
                  </li>
                }
                @if (a.percentageResult !== null) { <li>Wynik: <strong>{{ a.percentageResult }}%</strong></li> }
                @else if (sortKey() === 'result') { <li>Wynik: brak oceny</li> }
                @if (durationLabel(a); as duration) { <li>Czas wykonania: {{ duration }}</li> }
                @if (a.status === 'ProcessFinished') {
                  <li><span class="invite" [class.invite--yes]="a.invitedToNextStage">{{ a.invitedToNextStage ? 'Zaproszono na obronę' : 'Bez zaproszenia na obronę' }}</span></li>
                }
              </ul>
              <div class="actions">
                <a class="btn" [class.btn--primary]="a.status === 'SubmittedForReview'"
                  [routerLink]="['/panel/zgloszenia', a.applicationId]">{{ a.status === 'SubmittedForReview' ? 'Oceń' : 'Szczegóły' }}</a>
              </div>
            </li>
          }
        </ul>

        @if (totalPages() > 1) {
          <nav class="pager" aria-label="Paginacja">
            <button type="button" class="btn" [disabled]="pageNumber() <= 1" (click)="goToPage(pageNumber() - 1)">← Poprzednia</button>
            <span>Strona {{ pageNumber() }} z {{ totalPages() }} ({{ list.totalCount }} zgłoszeń)</span>
            <button type="button" class="btn" [disabled]="pageNumber() >= totalPages()" (click)="goToPage(pageNumber() + 1)">Następna →</button>
          </nav>
        }
      }
    }
  `,
  styles: `
    .head { margin: 8px 0 16px; }
    h1 { margin: 0; font-size: 26px; }
    .filters { display: flex; flex-direction: column; gap: 12px; margin-bottom: 16px; }
    .filters__offer {
      display: flex; flex-direction: column; gap: 8px; max-width: 480px;
      padding: 12px 14px; border: 2px solid var(--navy); border-radius: 16px; background: #fff;
      font-size: 14px; font-weight: 700; color: var(--navy);
    }
    .filters__offer select {
      padding: 10px 12px; border: 2px solid var(--blue); border-radius: 10px; background: #fff;
      color: var(--text); font: inherit; font-size: 15px; font-weight: 600;
    }
    select { padding: 8px 10px; border: 1px solid #c3ccd8; border-radius: 10px; background: #fff; font: inherit; font-weight: 400; }
    .sort { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; }
    .sort label { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 600; }
    .tabs { display: flex; flex-wrap: wrap; gap: 8px; }
    .tab { padding: 7px 16px; border: 2px solid var(--blue); border-radius: 999px; background: #fff; color: var(--text); font: inherit; font-size: 13px; cursor: pointer; }
    .tab--active { background: var(--blue); color: #fff; font-weight: 600; }
    .list { display: flex; flex-direction: column; gap: 14px; margin: 0; padding: 0; list-style: none; }
    .card { position: relative; display: flex; flex-direction: column; gap: 6px; padding: 16px 20px; border-radius: 24px; background: #fff; box-shadow: 0 1px 3px rgb(0 0 0 / 8%); }
    .card--done { background: #e7f6ec; }
    .card--review { background: #d7e8ff; border-left: 6px solid var(--navy); }
    .card--progress { background: #fff4cc; }
    .card:hover { box-shadow: 0 4px 14px rgb(0 0 0 / 14%); }
    .card__top { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
    .card__title { color: inherit; font-size: 17px; font-weight: 700; text-decoration: none; }
    .card__title::after { content: ''; position: absolute; inset: 0; border-radius: 24px; }
    .card__meta { margin: 0; color: var(--muted); font-size: 13px; }
    .dates { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 0; padding: 0; list-style: none; font-size: 13px; }
    .actions { position: relative; margin-top: 4px; }
    .actions .btn { padding: 6px 16px; font-size: 13px; }
    .badge { display: inline-block; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .status-NotStarted { background: #eceff3; color: #3b4350; }
    .status-InProgress { background: #fff3cd; color: #7a5a00; }
    .status-SubmittedForReview { background: #e3efff; color: #1f4f9e; }
    .status-ProcessFinished { background: #dff5e6; color: #1d6b3a; }
    .invite { padding: 2px 8px; border-radius: 6px; background: #eceff3; color: #3b4350; font-size: 11px; font-weight: 700; }
    .invite--yes { background: #dff5e6; color: #1d6b3a; }
    .late { margin-left: 6px; padding: 2px 8px; border-radius: 6px; background: #fdecec; color: #9b1c1c; font-size: 11px; font-weight: 700; }
    .pager { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 12px; margin-top: 20px; font-size: 13px; }
    .pager .btn[disabled] { opacity: 0.5; cursor: not-allowed; }
  `,
})
export class EmployerApplicationsPage {
  private readonly review = inject(EmployerReviewService);
  private readonly employers = inject(EmployersService);
  private readonly router = inject(Router);

  // Parametry zapytania (withComponentInputBinding): ?offerId=…&status=…&sort=…&direction=…&page=…
  readonly offerId = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly direction = input<string>();
  readonly page = input<string>();

  protected readonly sortOptions: { value: ApplicationSort; label: string }[] = [
    { value: 'result', label: 'Wynik oceny' },
    { value: 'appliedAt', label: 'Data zgłoszenia' },
    { value: 'duration', label: 'Czas wykonania zadania' },
    { value: 'status', label: 'Status zgłoszenia' },
    { value: 'name', label: 'Imię i nazwisko' },
  ];

  protected readonly tabs: { value: StatusFilter; label: string }[] = [
    { value: '', label: 'Wszystkie' },
    { value: 'SubmittedForReview', label: 'Do oceny' },
    { value: 'ProcessFinished', label: 'Ocenione' },
    { value: 'InProgress', label: 'W realizacji' },
    { value: 'NotStarted', label: 'Nie rozpoczęto' },
  ];

  protected readonly statusFilter = computed<StatusFilter>(() => {
    const value = this.status();
    return this.tabs.some((t) => t.value === value) ? (value as StatusFilter) : '';
  });
  protected readonly pageNumber = computed(() => Math.max(1, Math.floor(Number(this.page())) || 1));
  protected readonly sortKey = computed<ApplicationSort>(() => {
    const value = this.sort();
    return this.sortOptions.some((option) => option.value === value) ? (value as ApplicationSort) : 'appliedAt';
  });
  protected readonly sortDirection = computed<'asc' | 'desc'>(() => {
    const value = this.direction();
    if (value === 'asc' || value === 'desc') return value;
    return this.sortKey() === 'result' || this.sortKey() === 'appliedAt' ? 'desc' : 'asc';
  });
  protected readonly directionLabel = computed(() => {
    const descending = this.sortDirection() === 'desc';
    switch (this.sortKey()) {
      case 'result': return descending ? 'Od najwyższego' : 'Od najniższego';
      case 'appliedAt': return descending ? 'Od najnowszych' : 'Od najstarszych';
      case 'duration': return descending ? 'Od najdłuższego' : 'Od najkrótszego';
      case 'status': return descending ? 'Od końca procesu' : 'Od początku procesu';
      default: return descending ? 'Z–A' : 'A–Z';
    }
  });
  protected readonly hasFilters = computed(() => !!this.offerId() || this.statusFilter() !== '');

  protected readonly offers = rxResource({ stream: () => this.employers.offers(undefined, 1, 50) });
  /** Szkice nie mają zgłoszeń. */
  protected readonly offerOptions = computed(() => (this.offers.value()?.items ?? []).filter((o) => o.status !== 'Draft'));

  protected readonly applications = rxResource({
    params: () => ({
      offerId: this.offerId() || undefined,
      status: this.statusFilter() || undefined,
      sort: this.sortKey(),
      direction: this.sortDirection(),
      page: this.pageNumber(),
    }),
    stream: ({ params }) => this.review.applications({ ...params, pageSize: PAGE_SIZE }),
  });
  protected readonly errorText = computed(() => toUserMessage(this.applications.error()));
  protected readonly totalPages = computed(() => Math.max(1, Math.ceil((this.applications.value()?.totalCount ?? 0) / PAGE_SIZE)));
  protected readonly formatDate = formatDateTime;

  /** Czas od startu do wysłania. Brak którejś daty nie jest zerem. */
  protected durationLabel(a: EmployerApplicationDto): string | null {
    if (!a.startedAt || !a.submittedAt) return null;
    const minutes = Math.round((Date.parse(a.submittedAt) - Date.parse(a.startedAt)) / 60_000);
    return formatMinutes(Math.max(0, minutes));
  }

  /** Pracodawca widzi „Do oceny" / „Ocenione" zamiast statusów procesu. */
  protected statusLabel(a: EmployerApplicationDto): string {
    switch (a.status) {
      case 'SubmittedForReview': return 'Do oceny';
      case 'ProcessFinished': return 'Oceniono';
      case 'InProgress': return 'W realizacji';
      default: return 'Nie rozpoczęto';
    }
  }

  protected setOffer(event: Event): void {
    this.navigate({ offerId: (event.target as HTMLSelectElement).value || null, page: null });
  }

  protected setStatus(value: StatusFilter): void {
    this.navigate({ status: value || null, page: null });
  }

  protected setSort(event: Event): void {
    const sort = (event.target as HTMLSelectElement).value;
    this.navigate({ sort: sort === 'appliedAt' ? null : sort, direction: null, page: null });
  }

  protected toggleDirection(): void {
    const next = this.sortDirection() === 'desc' ? 'asc' : 'desc';
    const sort = this.sortKey();
    const fallback = sort === 'result' || sort === 'appliedAt' ? 'desc' : 'asc';
    this.navigate({
      sort: sort === 'appliedAt' ? null : sort,
      direction: next === fallback ? null : next,
      page: null,
    });
  }

  protected clearFilters(): void {
    this.navigate({ offerId: null, status: null, page: null });
  }

  protected goToPage(page: number): void {
    this.navigate({ page: page > 1 ? page : null });
  }

  private navigate(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }
}
