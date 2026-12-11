import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApplicationDetailDto, ApplicationSummaryDto, PagedResult } from '../models/api.models';

/** POST /api/tasks/{taskId}/applications, GET /api/applications/me, GET /api/applications/{id}. */
@Injectable({ providedIn: 'root' })
export class ApplicationsService {
  private readonly http = inject(HttpClient);

  /** Krok 1 aplikowania („Aplikuj”). Rozpoczęcie zadania to osobny krok (POST .../start). */
  apply(taskId: string): Observable<ApplicationSummaryDto> {
    return this.http.post<ApplicationSummaryDto>(`${environment.apiUrl}/tasks/${taskId}/applications`, null);
  }

  /** Źródło prawdy o stanie aplikacji studenta względem zadań. */
  mine(): Observable<PagedResult<ApplicationSummaryDto>> {
    return this.http.get<PagedResult<ApplicationSummaryDto>>(`${environment.apiUrl}/applications/me`);
  }

  get(applicationId: string): Observable<ApplicationDetailDto> {
    return this.http.get<ApplicationDetailDto>(`${environment.apiUrl}/applications/${applicationId}`);
  }
}
