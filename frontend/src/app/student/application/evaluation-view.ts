import { rxResource } from '@angular/core/rxjs-interop';
import { Component, computed, inject, input } from '@angular/core';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { formatDateTime } from '../../shared/labels';
import { StateMessage } from '../../shared/state-message';

/**
 * Wynik oceny (OcenaPrzyklad.png): wynik %, zaliczone/niezaliczone, tabela kryteriów,
 * feedback i informacja o kolejnym etapie. Wynik i zaliczenie wylicza backend.
 */
@Component({
  selector: 'app-evaluation-view',
  imports: [StateMessage],
  template: `
    @if (evaluation.isLoading()) {
      <app-state-message kind="loading" text="Ładowanie wyniku…" />
    } @else if (evaluation.error()) {
      <app-state-message kind="error" [text]="errorText()">
        <button type="button" class="btn btn--primary" (click)="evaluation.reload()">Spróbuj ponownie</button>
      </app-state-message>
    } @else if (evaluation.value(); as e) {
      <section class="result" [class.result--pass]="e.isPassed" [class.result--fail]="!e.isPassed">
        <div class="result__score">{{ e.percentageResult }}%</div>
        <div>
          <strong>{{ e.isPassed ? 'Zadanie zaliczone' : 'Zadanie niezaliczone' }}</strong>
          <p>Próg zaliczenia: {{ e.passThreshold }}% · oceniono {{ formatDateTime(e.evaluatedAt) }}</p>
        </div>
      </section>

      @if (!employerView()) {
      <section class="next" [class.next--yes]="invited()">
        @if (invited()) {
          <strong>Zaproszenie na obronę zadania na żywo.</strong> Pracodawca zaprosił Cię do obrony rozwiązania.
        } @else {
          <strong>Informacja o dalszym procesie.</strong> Na ten moment pracodawca nie zaprosił Cię na obronę zadania na żywo.
        }
      </section>
      }

      <h2>Ocena według kryteriów</h2>
      <div class="tablewrap">
        <table>
          <thead>
            <tr><th>Kryterium</th><th>Wybrany poziom</th><th>Waga</th><th>Wkład</th></tr>
          </thead>
          <tbody>
            @for (c of e.criteria; track c.criterionId) {
              <tr>
                <td>
                  <strong>{{ c.name }}</strong>
                  @if (c.comment) { <div class="comment">{{ c.comment }}</div> }
                </td>
                <td>{{ c.levelNumber }} <small>({{ c.levelDescription }})</small></td>
                <td>{{ c.weight }}%</td>
                <td>{{ c.contribution }}</td>
              </tr>
            }
          </tbody>
          <tfoot>
            <tr><td colspan="3">Wynik zadania</td><td>{{ e.percentageResult }}%</td></tr>
          </tfoot>
        </table>
      </div>

      @if (e.feedback) {
        <h2>Feedback</h2>
        <p class="feedback">{{ e.feedback }}</p>
      }
    }
  `,
  styles: `
    h2 { margin: 24px 0 8px; font-size: 18px; }
    .result { display: flex; align-items: center; gap: 18px; margin-top: 20px; padding: 16px 22px; border-radius: 20px; }
    .result p { margin: 2px 0 0; font-size: 13px; }
    .result__score { font-size: 36px; font-weight: 800; }
    .result--pass { background: #dff5e6; color: #14532d; }
    .result--fail { background: #fdecec; color: #7f1d1d; }
    .next { margin-top: 12px; padding: 12px 18px; border-radius: 16px; background: #eef3f9; font-size: 14px; }
    .next--yes { background: #e3efff; }
    .tablewrap { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #e3e8ef; text-align: left; vertical-align: top; }
    th { font-size: 12px; color: var(--muted); }
    tfoot td { font-weight: 800; border-bottom: 0; }
    .comment { margin-top: 4px; color: var(--muted); font-size: 12px; font-weight: 400; }
    .feedback { margin: 0; white-space: pre-line; }
  `,
})
export class EvaluationView {
  private readonly api = inject(ApplicationsService);

  readonly submissionId = input.required<string>();
  readonly invited = input(false);
  /** Widok pracodawcy: bez informacji o kolejnym etapie skierowanej do studenta. */
  readonly employerView = input(false);

  protected readonly evaluation = rxResource({
    params: () => this.submissionId(),
    stream: ({ params }) => this.api.evaluation(params),
  });
  protected readonly errorText = computed(() => toUserMessage(this.evaluation.error()));
  protected readonly formatDateTime = formatDateTime;
}
