import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ApplicationDetailDto,
  ApplicationSummaryDto,
  EvaluationDto,
  PagedResult,
  StartApplicationResponse,
  SubmissionDto,
  TaskMaterialDto,
} from '../models/api.models';

/** Endpointy aplikacji studenta (API_CONTRACT.md, sekcje 5, 6 i 9). */
@Injectable({ providedIn: 'root' })
export class ApplicationsService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  /** Krok 1 aplikowania („Aplikuj”). Rozpoczęcie zadania to osobny krok (start). */
  apply(taskId: string): Observable<ApplicationSummaryDto> {
    return this.http.post<ApplicationSummaryDto>(`${this.base}/tasks/${taskId}/applications`, null);
  }

  /** Źródło prawdy o stanie aplikacji studenta względem zadań. */
  mine(): Observable<PagedResult<ApplicationSummaryDto>> {
    return this.http.get<PagedResult<ApplicationSummaryDto>>(`${this.base}/applications/me`);
  }

  get(applicationId: string): Observable<ApplicationDetailDto> {
    return this.http.get<ApplicationDetailDto>(`${this.base}/applications/${applicationId}`);
  }

  /** „Rozpocznij”: backend ustawia startedAt i endsAt oraz zwraca pełną treść zadania. */
  start(applicationId: string): Observable<StartApplicationResponse> {
    return this.http.post<StartApplicationResponse>(`${this.base}/applications/${applicationId}/start`, null);
  }

  /** Finalne zgłoszenie (multipart/form-data: description, link, files). */
  submit(applicationId: string, form: FormData): Observable<SubmissionDto> {
    return this.http.post<SubmissionDto>(`${this.base}/applications/${applicationId}/submission`, form);
  }

  /** Materiał wejściowy. Backend oddaje plik dopiero po rozpoczęciu zadania. */
  downloadMaterial(applicationId: string, material: TaskMaterialDto): Observable<Blob> {
    return this.http
      .get(`${this.base}/applications/${applicationId}/materials/${material.materialId}`, { responseType: 'blob' })
      .pipe(
        tap((blob) => {
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = material.fileName;
          link.click();
          URL.revokeObjectURL(url);
        }),
      );
  }

  submission(applicationId: string): Observable<SubmissionDto> {
    return this.http.get<SubmissionDto>(`${this.base}/applications/${applicationId}/submission`);
  }

  evaluation(submissionId: string): Observable<EvaluationDto> {
    return this.http.get<EvaluationDto>(`${this.base}/submissions/${submissionId}/evaluation`);
  }
}
