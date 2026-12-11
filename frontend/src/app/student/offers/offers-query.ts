import { Injectable, signal } from '@angular/core';
import { Params } from '@angular/router';

/**
 * Ostatnio użyte filtry listy ofert (parametry adresu /oferty?…).
 * Linki „Wróć do ofert” na stronach oferty i zadania dołączają je do adresu,
 * dzięki czemu po powrocie lista ma te same filtry i stronę.
 */
@Injectable({ providedIn: 'root' })
export class OffersQuery {
  readonly params = signal<Params>({});
}
