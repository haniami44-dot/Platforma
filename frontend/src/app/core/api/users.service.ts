import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  StudentProfileDto,
  StudentProfileRequest,
  StudentSkillDto,
  StudentSkillsRequest,
  UserDto,
} from '../models/api.models';

/** GET /api/users/me, GET/PUT /api/students/me, GET/PUT /api/students/me/skills. */
@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly http = inject(HttpClient);

  /** Przy pierwszym wywołaniu backend tworzy konto z danych tokena. */
  me(): Observable<UserDto> {
    return this.http.get<UserDto>(`${environment.apiUrl}/users/me`);
  }

  getStudent(): Observable<StudentProfileDto> {
    return this.http.get<StudentProfileDto>(`${environment.apiUrl}/students/me`);
  }

  saveStudent(request: StudentProfileRequest): Observable<StudentProfileDto> {
    return this.http.put<StudentProfileDto>(`${environment.apiUrl}/students/me`, request);
  }

  /** Umiejętności zadeklarowane i potwierdzone (jedna lista, pola `declaredLevel` / `confirmedLevel`). */
  skills(): Observable<StudentSkillDto[]> {
    return this.http
      .get<{ items: StudentSkillDto[] }>(`${environment.apiUrl}/students/me/skills`)
      .pipe(map((r) => r.items));
  }

  /** Zapisuje wyłącznie umiejętności deklarowane; potwierdzonych nie da się ustawić z frontendu. */
  saveSkills(request: StudentSkillsRequest): Observable<unknown> {
    return this.http.put(`${environment.apiUrl}/students/me/skills`, request);
  }
}
