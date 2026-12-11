import { Component, computed, input } from '@angular/core';
import { OfferDto } from '../../core/models/api.models';
import { WORK_DIMENSION_LABELS, WORK_MODE_LABELS, formatMinutes } from '../../shared/labels';

/** Karta oferty na liście (wg ekran_startowy.png). Szczegóły oferty dojdą w kolejnym etapie. */
@Component({
  selector: 'app-offer-card',
  template: `
    @let o = offer();
    <article class="card">
      <div class="card__logo" aria-hidden="true">{{ o.employer.companyName }}</div>
      <div class="card__body">
        <div class="card__head">
          <h3>{{ o.title }}</h3>
          @if (o.applicationLimitReached) {
            <span class="badge badge--warn">Limit zgłoszeń osiągnięty</span>
          }
        </div>
        <p class="card__meta">{{ o.employer.companyName }} · {{ o.city }}</p>

        <ul class="tags" aria-label="Warunki pracy">
          <li>{{ o.position }}</li>
          <li>{{ dimensionLabel() }}</li>
          <li>{{ modeLabel() }}</li>
        </ul>

        @if (o.taskPreview; as task) {
          <p class="card__task">
            Zadanie: <strong>{{ task.title }}</strong> · czas: {{ time() }}
            @if (o.applicationLimit !== null) {
              · zgłoszenia: {{ o.applicationsCount }}/{{ o.applicationLimit }}
            }
          </p>
          <div class="skills">
            <span>Skille:</span>
            @for (skill of task.skills; track skill.skillId) {
              <span class="skill">{{ skill.name }}</span>
            }
          </div>
        }
      </div>
    </article>
  `,
  styles: `
    .card {
      display: flex;
      gap: 16px;
      padding: 16px;
      background: #fff;
      border-radius: 24px;
      box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
    }
    .card__logo {
      flex: none;
      display: grid;
      place-items: center;
      width: 72px;
      height: 72px;
      padding: 4px;
      border-radius: 20px;
      background: #1c1c1c;
      color: #fff;
      font-size: 10px;
      font-weight: 700;
      text-align: center;
      overflow: hidden;
      overflow-wrap: anywhere;
    }
    .card__body { flex: 1; min-width: 0; }
    .card__head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
    h3 { margin: 0; font-size: 17px; }
    .card__meta, .card__task { margin: 4px 0 0; font-size: 13px; color: var(--muted); }
    .card__task strong { color: var(--text); }
    .badge { flex: none; padding: 3px 10px; border-radius: 6px; font-size: 11px; font-weight: 600; }
    .badge--warn { background: #fff3cd; color: #7a5a00; }
    .tags { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; padding: 0; list-style: none; }
    .tags li {
      padding: 3px 12px;
      border: 2px solid var(--blue);
      border-radius: 10px;
      font-size: 12px;
    }
    .skills { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 10px; font-size: 12px; font-weight: 600; }
    .skill { padding: 2px 12px; border-radius: 10px; background: var(--blue); color: #fff; font-weight: 600; }
  `,
})
export class OfferCard {
  readonly offer = input.required<OfferDto>();

  protected readonly modeLabel = computed(() => WORK_MODE_LABELS[this.offer().workMode]);
  protected readonly dimensionLabel = computed(() => WORK_DIMENSION_LABELS[this.offer().workDimension]);
  protected readonly time = computed(() => formatMinutes(this.offer().taskPreview?.timeLimitMinutes ?? 0));
}
