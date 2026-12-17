import { Component, computed, input } from '@angular/core';

/** Wspólna definicja poziomów rubryki 0–3, używana w kreatorze, ocenie i podglądzie zadania. */
export const LEVEL_HINTS: Record<0 | 1 | 2 | 3, { label: string; example: string }> = {
  0: {
    label: 'brak',
    example: 'Rozwiązanie nie realizuje tego wymagania albo nie da się go ocenić.',
  },
  1: {
    label: 'częściowo',
    example: 'Widać początek, ale brakuje ważnej części, na przykład działa tylko jeden z kilku przypadków.',
  },
  2: {
    label: 'w większości',
    example: 'Wymaganie jest spełnione, zostały drobne braki lub błędy, na przykład jeden przypadek brzegowy.',
  },
  3: {
    label: 'w pełni',
    example: 'Wymaganie jest spełnione, także w przypadkach brzegowych.',
  },
};

@Component({
  selector: 'app-level-hint',
  template: `
    <span class="level-hint">
      <button type="button" class="level-hint__btn" [attr.aria-label]="'Poziom ' + level() + ': ' + text().label"
        (mousedown)="$event.preventDefault()" (click)="$event.stopPropagation()">?</button>
      <span class="level-hint__bubble" role="tooltip">
        <strong>{{ text().label }}.</strong> {{ text().example }}
      </span>
    </span>
  `,
  styles: `
    .level-hint { position: relative; display: inline-flex; vertical-align: middle; }
    .level-hint__btn {
      width: 18px; height: 18px; margin-left: 4px; padding: 0; border: 1px solid var(--blue); border-radius: 50%;
      background: #fff; color: var(--navy); font: inherit; font-size: 11px; font-weight: 700; line-height: 1; cursor: help;
    }
    .level-hint__bubble {
      display: none; position: absolute; z-index: 5; left: 0; top: calc(100% + 6px); width: max-content; max-width: 260px;
      padding: 8px 10px; border-radius: 10px; background: var(--navy); color: #fff; font-size: 12px; font-weight: 400;
      line-height: 1.4; text-align: left; white-space: normal;
    }
    .level-hint:hover .level-hint__bubble, .level-hint:focus-within .level-hint__bubble { display: block; }
  `,
})
export class LevelHint {
  readonly level = input.required<number>();
  protected readonly text = computed(() => LEVEL_HINTS[this.level() as 0 | 1 | 2 | 3] ?? LEVEL_HINTS[0]);
}
