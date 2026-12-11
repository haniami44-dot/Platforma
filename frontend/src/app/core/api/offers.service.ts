import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { OfferDto, OffersQuery, PagedResult } from '../models/api.models';

/** GET /api/offers, GET /api/offers/{offerId}. */
@Injectable({ providedIn: 'root' })
export class OffersService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/offers`;

  list(query: OffersQuery = {}): Observable<PagedResult<OfferDto>> {
    let params = new HttpParams();
    if (query.search) params = params.set('search', query.search);
    if (query.city) params = params.set('city', query.city);
    if (query.workMode) params = params.set('workMode', query.workMode);
    if (query.workDimension) params = params.set('workDimension', query.workDimension);
    if (query.categoryId) params = params.set('categoryId', query.categoryId);
    if (query.skillIds?.length) params = params.set('skillIds', query.skillIds.join(','));
    if (query.page) params = params.set('page', query.page);
    if (query.pageSize) params = params.set('pageSize', query.pageSize);
    return this.http.get<PagedResult<OfferDto>>(this.base, { params });
  }

  get(offerId: string): Observable<OfferDto> {
    return this.http.get<OfferDto>(`${this.base}/${offerId}`);
  }
}
