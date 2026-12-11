import { Component, input } from '@angular/core';

/** Komunikat stanu strony: ładowanie, błąd lub brak danych. Akcje (przyciski) wstawiamy jako treść. */
@Component({
  selector: 'app-state-message',
  template: `
    <div class="state" [class.state--error]="kind() === 'error'" [attr.role]="kind() === 'error' ? 'alert' : 'status'">
      @if (kind() === 'loading') {
        <div class="spinner" aria-hidden="true"></div>
      }
      <p>{{ text() }}</p>
      <div class="state__actions"><ng-content /></div>
    </div>
  `,
  styles: `
    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      padding: 48px 16px;
      border-radius: 24px;
      background: #fff;
      text-align: center;
    }
    .state--error { color: #9b1c1c; }
    p { margin: 0; }
    .state__actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
    .state__actions:empty { display: none; }
    .spinner {
      width: 32px;
      height: 32px;
      border: 4px solid #d6ecff;
      border-top-color: var(--blue);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
  `,
})
export class StateMessage {
  readonly kind = input.required<'loading' | 'error' | 'empty'>();
  readonly text = input.required<string>();
}
