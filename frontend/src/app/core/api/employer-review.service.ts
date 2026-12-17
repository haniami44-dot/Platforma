import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AttachmentDto,
  EmployerApplicationDto,
  EmployerApplicationsQuery,
  EvaluationDto,
  EvaluationRequest,
  NextStageResponse,
  PagedResult,
  RubricDto,
} from '../models/api.models';

/**
 * Przeglądanie zgłoszeń i ocenianie (API_CONTRACT.md, sekcje 8, 9 i 11):
 * GET /api/employers/me/applications, GET /api/tasks/{id}/rubric,
 * POST /api/submissions/{id}/evaluation, GET /api/submissions/{id}/attachments/{attachmentId}.
 * Szczegóły aplikacji, zgłoszenie i ocenę pobiera istniejący ApplicationsService.
 */
@Injectable({ providedIn: 'root' })
export class EmployerReviewService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  applications(query: EmployerApplicationsQuery = {}): Observable<PagedResult<EmployerApplicationDto>> {
    let params = new HttpParams();
    if (query.offerId) params = params.set('offerId', query.offerId);
    if (query.status) params = params.set('status', query.status);
    if (query.sort) params = params.set('sort', query.sort);
    if (query.direction) params = params.set('direction', query.direction);
    if (query.page) params = params.set('page', query.page);
    if (query.pageSize) params = params.set('pageSize', query.pageSize);
    return this.http.get<PagedResult<EmployerApplicationDto>>(`${this.api}/employers/me/applications`, { params });
  }

  /** Dla właściciela rubryka zawiera `criterionLevelId` poziomów. */
  rubric(taskId: string): Observable<RubricDto> {
    return this.http.get<RubricDto>(`${this.api}/tasks/${taskId}/rubric`);
  }

  /** Ocena jest ostateczna (jedna na zgłoszenie); wynik wylicza backend. */
  evaluate(submissionId: string, request: EvaluationRequest): Observable<EvaluationDto> {
    return this.http.post<EvaluationDto>(`${this.api}/submissions/${submissionId}/evaluation`, request);
  }

  /** Decyzja o zaproszeniu do kolejnego etapu (niezależna od wyniku; `invited: false` cofa zaproszenie). */
  setNextStage(applicationId: string, invited: boolean): Observable<NextStageResponse> {
    return this.http.post<NextStageResponse>(`${this.api}/applications/${applicationId}/next-stage`, { invited });
  }

  /**
   * Pobranie załącznika. Endpoint wymaga tokenu, więc zwykły link nie wystarczy:
   * pobieramy plik jako blob (z nagłówkiem Authorization) i zapisujemy go w przeglądarce.
   */
  downloadAttachment(submissionId: string, attachment: AttachmentDto): Observable<Blob> {
    return this.http
      .get(`${this.api}/submissions/${submissionId}/attachments/${attachment.attachmentId}`, { responseType: 'blob' })
      .pipe(
        tap((blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = attachment.fileName;
          link.click();
          URL.revokeObjectURL(url);
        }),
      );
  }
}
