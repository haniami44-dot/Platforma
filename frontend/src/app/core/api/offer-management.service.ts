import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  OfferDto,
  OfferRequest,
  RubricCriterionPreviewDto,
  RubricRequest,
  TaskMaterialDto,
  TaskOwnerDto,
  TaskRequest,
  TaskTemplateCatalogDto,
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

  templates(): Observable<TaskTemplateCatalogDto> {
    return this.http.get<TaskTemplateCatalogDto>(`${this.api}/task-templates`);
  }

  /** Kopiuje szablon do zwykłego zadania tej oferty. Szablon zostaje w katalogu. */
  applyTemplate(offerId: string, templateId: string, languageSkillId: string | null): Observable<TaskOwnerDto> {
    return this.http.post<TaskOwnerDto>(`${this.api}/offers/${offerId}/task/from-template`, {
      templateId,
      languageSkillId,
    });
  }

  materials(taskId: string): Observable<TaskMaterialDto[]> {
    return this.http.get<TaskMaterialDto[]>(`${this.api}/tasks/${taskId}/materials`);
  }

  uploadMaterial(taskId: string, file: File): Observable<TaskMaterialDto> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post<TaskMaterialDto>(`${this.api}/tasks/${taskId}/materials`, body);
  }

  deleteMaterial(taskId: string, materialId: string): Observable<void> {
    return this.http.delete<void>(`${this.api}/tasks/${taskId}/materials/${materialId}`);
  }

  downloadMaterial(taskId: string, material: TaskMaterialDto): Observable<Blob> {
    return this.http
      .get(`${this.api}/tasks/${taskId}/materials/${material.materialId}`, { responseType: 'blob' })
      .pipe(tap((blob) => saveBlob(blob, material.fileName)));
  }

  /** Zastępuje całą rubrykę zadania. */
  saveRubric(taskId: string, request: RubricRequest): Observable<{ taskId: string; criteria: RubricCriterionPreviewDto[] }> {
    return this.http.put<{ taskId: string; criteria: RubricCriterionPreviewDto[] }>(
      `${this.api}/tasks/${taskId}/rubric`,
      request,
    );
  }
}

function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}
