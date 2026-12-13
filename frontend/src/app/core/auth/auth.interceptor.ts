import { HttpBackend, HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, finalize, map, shareReplay, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
class CsrfToken {
  private readonly http = new HttpClient(inject(HttpBackend));
  private inFlight: Observable<string> | undefined;

  request(): Observable<string> {
    return (this.inFlight ??= this.http.get<{ token: string }>(`${environment.apiUrl}/auth/csrf`).pipe(
      map(({ token }) => token),
      finalize(() => { this.inFlight = undefined; }),
      shareReplay(1),
    ));
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl + '/')) return next(req);

  if (environment.useMockApi) {
    const token = inject(AuthService).mockToken();
    return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
  }

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next(req);

  return inject(CsrfToken).request().pipe(
    switchMap((token) => next(req.clone({ setHeaders: { 'X-XSRF-TOKEN': token } }))),
  );
};
