import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CategoryDto, SkillDto } from '../models/api.models';

/** GET /api/categories, GET /api/skills (listy bez paginacji: { items }). */
@Injectable({ providedIn: 'root' })
export class DictionariesService {
  private readonly http = inject(HttpClient);

  categories(): Observable<CategoryDto[]> {
    return this.http
      .get<{ items: CategoryDto[] }>(`${environment.apiUrl}/categories`)
      .pipe(map((r) => r.items));
  }

  skills(): Observable<SkillDto[]> {
    return this.http
      .get<{ items: SkillDto[] }>(`${environment.apiUrl}/skills`)
      .pipe(map((r) => r.items));
  }
}
