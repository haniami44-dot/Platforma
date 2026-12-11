import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { StudentProfileDto, StudentProfileRequest, UserDto } from '../models/api.models';

/** GET /api/users/me, GET/PUT /api/students/me. */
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
}
