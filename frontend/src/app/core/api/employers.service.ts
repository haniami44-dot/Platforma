import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EmployerOfferDto,
  EmployerProfileDto,
  EmployerProfileRequest,
  OfferStatus,
  PagedResult,
} from '../models/api.models';

/** GET/PUT /api/employers/me oraz GET /api/employers/me/offers. */
@Injectable({ providedIn: 'root' })
export class EmployersService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/employers/me`;

  /** 404 NOT_FOUND, gdy pracodawca nie ma jeszcze profilu firmy. */
  profile(): Observable<EmployerProfileDto> {
    return this.http.get<EmployerProfileDto>(this.base);
  }

  /** Tworzy lub aktualizuje profil (pierwsze wywołanie ustawia typ profilu na Employer). */
  saveProfile(request: EmployerProfileRequest): Observable<EmployerProfileDto> {
    return this.http.put<EmployerProfileDto>(this.base, request);
  }

  offers(status?: OfferStatus, page = 1, pageSize = 20): Observable<PagedResult<EmployerOfferDto>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    return this.http.get<PagedResult<EmployerOfferDto>>(`${this.base}/offers`, { params });
  }
}
