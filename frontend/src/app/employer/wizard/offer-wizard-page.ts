import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of, switchMap } from 'rxjs';
import { toUserMessage } from '../../core/api/api-error';
import { EmployersService } from '../../core/api/employers.service';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { OffersService } from '../../core/api/offers.service';
import { OfferDto, RubricCriterionPreviewDto, TaskOwnerDto } from '../../core/models/api.models';
import { StateMessage } from '../../shared/state-message';
import { OfferStep } from './offer-step';
import { ReviewStep } from './review-step';
import { RubricStep } from './rubric-step';
import { TaskStep } from './task-step';
import { TemplateStep } from './template-step';
import { WizardDrafts } from './wizard-drafts';

type Step = 1 | 2 | 3 | 4;

/**
 * Kreator oferty: 1) oferta, 2) zadanie, 3) rubryka, 4) podgląd i publikacja.
 * Każdy krok zapisuje dane w API jako szkic (Draft), więc można wrócić później z panelu.
 * Trasy: `panel/oferty/nowa` oraz `panel/oferty/:offerId/edytuj` (tylko szkice).
 */
@Component({
  selector: 'app-offer-wizard-page',
  providers: [WizardDrafts],
  imports: [RouterLink, StateMessage, OfferStep, TaskStep, TemplateStep, RubricStep, ReviewStep],
  template: `
    <a class="back-link" routerLink="/panel">← Wróć do panelu</a>
    <h1>{{ offerId() ? 'Edycja oferty' : 'Nowa oferta' }}</h1>

    @if (loading()) {
      <app-state-message kind="loading" text="Ładowanie…" />
    } @else if (loadError(); as message) {
      <app-state-message kind="error" [text]="message">
        <button type="button" class="btn btn--primary" (click)="load()">Spróbuj ponownie</button>
        <a class="btn" routerLink="/panel">Wróć do panelu</a>
      </app-state-message>
    } @else if (locked()) {
      <app-state-message kind="empty" text="Edytować można tylko szkice ofert. Ta oferta jest już opublikowana lub zamknięta.">
        <a class="btn btn--primary" routerLink="/panel">Wróć do panelu</a>
      </app-state-message>
    } @else if (!approved() && !offer()) {
      <app-state-message kind="empty" text="Konto firmy czeka na zatwierdzenie. Tworzenie ofert będzie możliwe po zatwierdzeniu konta.">
        <a class="btn btn--primary" routerLink="/panel">Wróć do panelu</a>
      </app-state-message>
    } @else {
      <ol class="steps" aria-label="Kroki kreatora">
        @for (s of steps; track s.no) {
          <li>
            <button type="button" class="step" [class.step--active]="step() === s.no" [class.step--done]="isDone(s.no)"
              [disabled]="!canOpen(s.no)" [attr.aria-current]="step() === s.no ? 'step' : null" (click)="step.set(s.no)">
              <span class="step__no">{{ isDone(s.no) && step() !== s.no ? '✓' : s.no }}</span> {{ s.label }}
            </button>
          </li>
        }
      </ol>

      @switch (step()) {
        @case (1) { <app-offer-step [offer]="offer()" [task]="task()" (saved)="onOfferSaved($event)" /> }
        @case (2) {
          @if (!task() && !ownTask()) {
            <app-template-step [offerId]="offer()!.offerId" (applied)="onTemplateApplied($event)" (custom)="ownTask.set(true)" (back)="step.set(1)" />
          } @else {
            <app-task-step [offerId]="offer()!.offerId" [draftSkillIds]="offer()!.draftSkillIds ?? []"
              [task]="task()" (saved)="onTaskSaved($event)" (back)="leaveTask()" />
          }
        }
        @case (3) {
          <app-rubric-step [task]="task()!" (saved)="onRubricSaved($event)" (back)="step.set(2)" />
        }
        @case (4) {
          <app-review-step [offer]="offer()!" [task]="task()!" [approved]="approved()" (back)="step.set(3)" />
        }
      }
    }
  `,
  styles: `
    h1 { margin: 8px 0 16px; font-size: 26px; }
    :host { display: block; max-width: 820px; margin: 0 auto; }
    .steps { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 16px; padding: 0; list-style: none; }
    .step { display: flex; align-items: center; gap: 8px; padding: 8px 16px; border: 2px solid var(--blue); border-radius: 999px; background: #fff; color: var(--text); font: inherit; font-size: 13px; cursor: pointer; }
    .step[disabled] { opacity: 0.45; cursor: not-allowed; }
    .step--active { background: var(--blue); color: #fff; font-weight: 600; }
    .step--active .step__no { background: #fff; color: var(--navy); }
    .step__no { display: inline-grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: #e8f5ff; font-size: 12px; font-weight: 700; }
    .step--done:not(.step--active) .step__no { background: #1d6b3a; color: #fff; }
  `,
})
export class OfferWizardPage implements OnInit {
  private readonly drafts = inject(WizardDrafts);
  private readonly offers = inject(OffersService);
  private readonly management = inject(OfferManagementService);
  private readonly employers = inject(EmployersService);

  /** Parametr trasy `panel/oferty/:offerId/edytuj`; brak = nowa oferta. */
  readonly offerId = input<string>();

  protected readonly steps: { no: Step; label: string }[] = [
    { no: 1, label: 'Oferta' },
    { no: 2, label: 'Zadanie' },
    { no: 3, label: 'Rubryka' },
    { no: 4, label: 'Podgląd i publikacja' },
  ];

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly offer = signal<OfferDto | null>(null);
  protected readonly task = signal<TaskOwnerDto | null>(null);
  protected readonly step = signal<Step>(1);
  protected readonly approved = signal(true);
  /** Puste zadanie zamiast katalogu szablonów. Po zapisie zadania wybór znika. */
  protected readonly ownTask = signal(false);
  /** Oferta nie jest szkicem, więc nie można jej edytować w kreatorze. */
  protected readonly locked = computed(() => !!this.offer() && this.offer()!.status !== 'Draft');

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    const id = this.offerId();
    forkJoin({
      profile: this.employers.profile(),
      offer: id ? this.offers.get(id) : of(null),
    })
      .pipe(
        switchMap(({ profile, offer }) => {
          this.approved.set(profile.isApproved);
          const taskId = offer?.taskPreview?.taskId;
          return forkJoin({
            offer: of(offer),
            task: taskId ? this.management.getTask(taskId) : of(null),
          });
        }),
      )
      .subscribe({
        next: ({ offer, task }) => {
          this.offer.set(offer);
          this.task.set(task);
          // Edycja szkicu: otwórz pierwszy niedokończony krok.
          this.step.set(!offer ? 1 : !task ? 2 : task.rubricPreview.length === 0 ? 3 : 4);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(toUserMessage(err, 'Ta oferta nie istnieje lub nie masz do niej dostępu.'));
          this.loading.set(false);
        },
      });
  }

  protected isDone(step: Step): boolean {
    switch (step) {
      case 1: return !!this.offer();
      case 2: return !!this.task();
      case 3: return (this.task()?.rubricPreview.length ?? 0) > 0;
      default: return false;
    }
  }

  protected canOpen(step: Step): boolean {
    switch (step) {
      case 1: return true;
      case 2: return !!this.offer();
      default: return !!this.task();
    }
  }

  protected onOfferSaved(offer: OfferDto): void {
    this.offer.set(offer);
    const preview = offer.taskPreview;
    if (preview) {
      this.task.update((task) => task ? { ...task, ...preview } : task);
    }
    this.step.set(2);
  }

  protected onTemplateApplied(task: TaskOwnerDto): void {
    this.drafts.task = null;
    this.task.set(task);
    this.ownTask.set(false);
  }

  protected leaveTask(): void {
    if (this.task() || !this.offer()?.draftSkillIds?.length) this.step.set(1);
    else this.ownTask.set(false);
  }

  protected onTaskSaved(task: TaskOwnerDto): void {
    this.task.set(task);
    this.step.set(3);
  }

  protected onRubricSaved(criteria: RubricCriterionPreviewDto[]): void {
    this.task.update((t) => (t ? { ...t, rubricPreview: criteria } : t));
    this.step.set(4);
  }
}
