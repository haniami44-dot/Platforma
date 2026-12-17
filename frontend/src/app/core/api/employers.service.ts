import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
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
  /** Adres obiektowy aktualnego logo, albo null gdy go nie ma. */
  readonly logoUrl = signal<string | null>(null);
  private logoRequest = 0;

  /** 404 NOT_FOUND, gdy pracodawca nie ma jeszcze profilu firmy. */
  profile(): Observable<EmployerProfileDto> {
    return this.http.get<EmployerProfileDto>(this.base);
  }

  /** Tworzy lub aktualizuje profil (pierwsze wywołanie ustawia typ profilu na Employer). */
  saveProfile(request: EmployerProfileRequest): Observable<EmployerProfileDto> {
    return this.http.put<EmployerProfileDto>(this.base, request);
  }

  uploadLogo(file: File): Observable<void> {
    const body = new FormData();
    body.append('file', file);
    return this.http.put<void>(`${this.base}/logo`, body);
  }

  deleteLogo(): Observable<void> {
    return this.http.delete<void>(`${this.base}/logo`);
  }

  /**
   * Pobiera logo z serwera. Parametr pomija cache przeglądarki po zapisie.
   * Zwraca false, gdy logo nie ma albo odpowiedź nie jest obrazem.
   */
  refreshLogo(): Observable<boolean> {
    const request = ++this.logoRequest;
    return this.http.get(`${this.base}/logo`, { responseType: 'blob', params: { v: String(Date.now()) } }).pipe(
      tap((blob) => {
        if (request !== this.logoRequest) return;
        const visible = blob.size > 0 && (blob.type === '' || blob.type.startsWith('image/'));
        this.replaceLogo(visible ? URL.createObjectURL(blob) : null);
      }),
      map((blob) => request === this.logoRequest && blob.size > 0 && (blob.type === '' || blob.type.startsWith('image/'))),
      catchError(() => {
        if (request === this.logoRequest) this.replaceLogo(null);
        return of(false);
      }),
    );
  }

  clearLogo(): void {
    this.logoRequest++;
    this.replaceLogo(null);
  }

  private replaceLogo(url: string | null): void {
    const previous = this.logoUrl();
    if (previous) URL.revokeObjectURL(previous);
    this.logoUrl.set(url);
  }

  offers(status?: OfferStatus, page = 1, pageSize = 20): Observable<PagedResult<EmployerOfferDto>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (status) params = params.set('status', status);
    return this.http.get<PagedResult<EmployerOfferDto>>(`${this.base}/offers`, { params });
  }
}
