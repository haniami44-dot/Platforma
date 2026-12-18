import { Component, computed, effect, input, signal } from '@angular/core';

/** Miniatura logo firmy. Gdy pliku nie ma albo się nie wczyta, zostają inicjały. */
@Component({
  selector: 'app-company-mark',
  template: `
    @if (showImage()) {
      <img [src]="src()" [alt]="alt() || 'Logo firmy ' + name()" (error)="failed.set(true)" />
    } @else if (initials(); as letters) {
      <span class="letters">{{ letters }}</span>
    } @else {
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path fill="currentColor" d="M4 20V6.5L12 3l8 3.5V20h-6v-5H10v5H4zm2-2h2v-3h4v3h6V7.7l-6-2.6-6 2.6V18z" />
      </svg>
    }
  `,
  styles: `
    :host {
      display: grid;
      place-items: center;
      overflow: hidden;
      background: #eef4ff;
      color: var(--navy);
      border: 2px solid #d7e8f8;
    }
    img { width: 100%; height: 100%; object-fit: contain; background: #fff; }
    .letters { font-weight: 700; letter-spacing: 0.04em; line-height: 1; }
    svg { width: 58%; height: 58%; }
  `,
})
export class CompanyMark {
  readonly name = input('');
  readonly src = input<string | null>(null);
  readonly alt = input('');

  protected readonly failed = signal(false);
  protected readonly showImage = computed(() => !!this.src() && !this.failed());
  protected readonly initials = computed(() => companyInitials(this.name()));

  constructor() {
    effect(() => {
      this.src();
      this.failed.set(false);
    });
  }
}

export function companyInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}
