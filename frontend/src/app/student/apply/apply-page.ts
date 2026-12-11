import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { toUserMessage } from '../../core/api/api-error';
import { ApplicationsService } from '../../core/api/applications.service';
import { OffersService } from '../../core/api/offers.service';
import { StateMessage } from '../../shared/state-message';

/**
 * Krok 1 aplikowania (POST /api/tasks/{taskId}/applications), po którym otwiera się ekran
 * „Zanim zaczniesz”. Trasa jest chroniona (zalogowany student z profilem), więc po
 * logowaniu i uzupełnieniu profilu użytkownik wraca tutaj automatycznie.
 */
@Component({
  selector: 'app-apply-page',
  imports: [RouterLink, StateMessage],
  template: `
    @if (error(); as message) {
      <app-state-message kind="error" [text]="message">
        <a class="btn btn--primary" [routerLink]="['/oferty', offerId(), 'zadanie']">Wróć do zadania</a>
        <a class="btn" routerLink="/oferty">Lista ofert</a>
      </app-state-message>
    } @else {
      <app-state-message kind="loading" text="Zgłaszanie do zadania…" />
    }
  `,
})
export class ApplyPage implements OnInit {
  private readonly offers = inject(OffersService);
  private readonly applications = inject(ApplicationsService);
  private readonly router = inject(Router);

  readonly offerId = input.required<string>();
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.offers
      .get(this.offerId())
      .pipe(switchMap((offer) => this.applications.apply(offer.taskPreview!.taskId)))
      .subscribe({
        next: (application) => void this.router.navigate(['/aplikacje', application.applicationId], { replaceUrl: true }),
        error: (err: unknown) => this.handleError(err),
      });
  }

  private handleError(err: unknown): void {
    // Student już aplikował (np. odświeżenie strony): przejdź do istniejącej aplikacji.
    if (err instanceof HttpErrorResponse && err.error?.code === 'ALREADY_APPLIED') {
      this.applications.mine().subscribe({
        next: (list) => {
          const existing = list.items.find((a) => a.offerId === this.offerId());
          if (existing) void this.router.navigate(['/aplikacje', existing.applicationId], { replaceUrl: true });
          else this.error.set(toUserMessage(err));
        },
        error: () => this.error.set(toUserMessage(err)),
      });
      return;
    }
    this.error.set(toUserMessage(err, 'Ta oferta nie istnieje lub nie jest już dostępna.'));
  }
}
