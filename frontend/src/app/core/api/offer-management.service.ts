import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  OfferDto,
  OfferRequest,
  RubricCriterionPreviewDto,
  RubricRequest,
  TaskOwnerDto,
  TaskRequest,
} from '../models/api.models';

/**
 * Tworzenie i publikowanie oferty przez pracodawcę (API_CONTRACT.md, sekcje 3, 4 i 8):
 * POST/PUT /api/offers, POST /api/offers/{id}/publish, POST /api/offers/{id}/task,
 * GET/PUT /api/tasks/{id}, PUT /api/tasks/{id}/rubric.
 */
@Injectable({ providedIn: 'root' })
export class OfferManagementService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  createOffer(request: OfferRequest): Observable<OfferDto> {
    return this.http.post<OfferDto>(`${this.api}/offers`, request);
  }

  updateOffer(offerId: string, request: OfferRequest): Observable<OfferDto> {
    return this.http.put<OfferDto>(`${this.api}/offers/${offerId}`, request);
  }

  /** Draft -> Open; backend sprawdza kompletność zadania, rubryki i zatwierdzenie konta. */
  publishOffer(offerId: string): Observable<OfferDto> {
    return this.http.post<OfferDto>(`${this.api}/offers/${offerId}/publish`, {});
  }

  /** Open -> Closed. Zgłoszenia zostają. */
  closeOffer(offerId: string): Observable<OfferDto> {
    return this.http.post<OfferDto>(`${this.api}/offers/${offerId}/close`, {});
  }

  /** Tylko oferta bez zgłoszeń. Przy zgłoszeniach backend zwraca 409. */
  deleteOffer(offerId: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/offers/${offerId}`);
  }

  createTask(offerId: string, request: TaskRequest): Observable<TaskOwnerDto> {
    return this.http.post<TaskOwnerDto>(`${this.api}/offers/${offerId}/task`, request);
  }

  /** Dla właściciela odpowiedź zawiera także `detailedDescription`. */
  getTask(taskId: string): Observable<TaskOwnerDto> {
    return this.http.get<TaskOwnerDto>(`${this.api}/tasks/${taskId}`);
  }

  updateTask(taskId: string, request: TaskRequest): Observable<TaskOwnerDto> {
    return this.http.put<TaskOwnerDto>(`${this.api}/tasks/${taskId}`, request);
  }

  /** Zastępuje całą rubrykę zadania. */
  saveRubric(taskId: string, request: RubricRequest): Observable<{ taskId: string; criteria: RubricCriterionPreviewDto[] }> {
    return this.http.put<{ taskId: string; criteria: RubricCriterionPreviewDto[] }>(
      `${this.api}/tasks/${taskId}/rubric`,
      request,
    );
  }
}
