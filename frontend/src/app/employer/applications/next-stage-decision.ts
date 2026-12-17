import { Component, inject, input, linkedSignal, output, signal } from '@angular/core';
import { toUserMessage } from '../../core/api/api-error';
import { EmployerReviewService } from '../../core/api/employer-review.service';

/**
 * Decyzja o zaproszeniu do kolejnego etapu (POST /api/applications/{id}/next-stage, body { invited }).
 * Dostępna po ocenie, niezależnie od tego, czy student zaliczył zadanie. Decyzję można zmienić
 * (zaproszenie można cofnąć i ponowić). Kolejne etapy odbywają się poza platformą.
 */
@Component({
  selector: 'app-next-stage-decision',
  template: `
    <section class="box" aria-labelledby="next-stage-heading">
      <h2 id="next-stage-heading">Obrona zadania na żywo</h2>

      <p class="status" [class.status--yes]="current()" role="status">
        @if (current()) {
          <strong>Zaproszono na obronę zadania na żywo.</strong> Kandydat widzi zaproszenie w swoich rekrutacjach.
        } @else {
          <strong>Nie zaproszono na obronę.</strong> Możesz zaprosić kandydata niezależnie od wyniku zadania.
        }
      </p>

      @if (success()) { <p class="success" role="status">{{ success() }}</p> }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

      @if (!confirming()) {
        <button type="button" class="btn" [class.btn--primary]="!current()" (click)="ask()">
          {{ current() ? 'Cofnij zaproszenie' : 'Zaproś na obronę zadania na żywo' }}
        </button>
      } @else {
        <div class="confirm" role="alertdialog" aria-labelledby="next-stage-confirm">
          <p id="next-stage-confirm">
            @if (current()) {
              Czy na pewno chcesz <strong>cofnąć zaproszenie</strong> na obronę zadania na żywo?
            } @else {
              Czy na pewno chcesz <strong>zaprosić kandydata na obronę zadania na żywo</strong>?
              To tylko oznaczenie widoczne dla kandydata. Sama obrona odbywa się poza platformą.
              Decyzję możesz później zmienić.
            }
          </p>
          <div class="actions">
            <button type="button" class="btn" [disabled]="sending()" (click)="confirming.set(false)">Anuluj</button>
            <button type="button" class="btn btn--primary" [disabled]="sending()" (click)="send()">
              {{ sending() ? 'Zapisywanie…' : current() ? 'Tak, cofnij zaproszenie' : 'Tak, zaproś' }}
            </button>
          </div>
        </div>
      }
    </section>
  `,
  styles: `
    .box { margin-top: 24px; }
    h2 { margin: 0 0 8px; font-size: 18px; }
    .status { margin: 0 0 12px; padding: 12px 18px; border-radius: 16px; background: #eef3f9; font-size: 14px; }
    .status--yes { background: #dff5e6; color: #14532d; }
    .success { margin: 0 0 12px; color: #14532d; font-size: 14px; font-weight: 600; }
    .error { margin: 0 0 12px; color: #b3261e; font-size: 14px; }
    .confirm { padding: 14px 18px; border: 2px solid var(--blue); border-radius: 18px; background: #fff; font-size: 14px; }
    .confirm p { margin: 0 0 10px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; }
  `,
})
export class NextStageDecision {
  private readonly api = inject(EmployerReviewService);

  readonly applicationId = input.required<string>();
  /** Aktualna decyzja z backendu (invitedToNextStage). */
  readonly invited = input.required<boolean>();
  /** Backend zapisał nową decyzję. */
  readonly changed = output<boolean>();

  /** Pokazywana decyzja: z backendu, a po udanym zapisie od razu zaktualizowana. */
  protected readonly current = linkedSignal(() => this.invited());
  protected readonly confirming = signal(false);
  protected readonly sending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);

  protected ask(): void {
    this.error.set(null);
    this.success.set(null);
    this.confirming.set(true);
  }

  protected send(): void {
    const target = !this.current();
    this.sending.set(true);
    this.error.set(null);
    this.api.setNextStage(this.applicationId(), target).subscribe({
      next: (res) => {
        this.sending.set(false);
        this.confirming.set(false);
        this.current.set(res.invitedToNextStage);
        this.success.set(res.invitedToNextStage ? 'Zaproszenie na obronę zostało zapisane.' : 'Zaproszenie na obronę zostało cofnięte.');
        this.changed.emit(res.invitedToNextStage);
      },
      error: (err: unknown) => {
        this.sending.set(false);
        this.confirming.set(false);
        this.error.set(toUserMessage(err));
      },
    });
  }
}
