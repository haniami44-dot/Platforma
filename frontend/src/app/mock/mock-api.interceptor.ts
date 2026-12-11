import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { mergeMap, of, throwError, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import { MOCK_CATEGORIES, MOCK_OFFERS, MOCK_SKILLS, queryOffers } from './mock-data';

/**
 * Mock API: odpowiada na te same adresy co backend (API_CONTRACT.md).
 * Włączany wyłącznie przez environment.useMockApi (zob. app.config.ts).
 * Dane są tylko w pamięci i nie są nigdzie zapisywane.
 *
 * Symulacja stanów (parametr w adresie strony, np. http://localhost:4200/oferty?mock=error):
 *   ?mock=error  - błąd serwera (500)
 *   ?mock=empty  - pusta lista ofert
 *   ?mock=slow   - wolna odpowiedź (3 s)
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl + '/')) {
    return next(req);
  }

  const path = req.url.slice(environment.apiUrl.length); // np. "/offers"
  const mode = new URLSearchParams(globalThis.location?.search ?? '').get('mock');
  const delayMs = mode === 'slow' ? 3000 : 350;

  const respond = (status: number, body: unknown) =>
    timer(delayMs).pipe(
      mergeMap(() =>
        status < 400
          ? of(new HttpResponse({ status, body, url: req.url }))
          : throwError(() => new HttpErrorResponse({ status, error: body, url: req.url })),
      ),
    );

  const error = (status: number, code: string, message: string) =>
    respond(status, { code, message, details: null });

  if (req.method === 'GET') {
    if (mode === 'error') {
      return error(500, 'INTERNAL_ERROR', 'Błąd serwera (symulacja).');
    }

    if (path === '/offers') {
      const result = queryOffers(req.params);
      return respond(200, mode === 'empty' ? { ...result, items: [], totalCount: 0 } : result);
    }

    const offerMatch = /^\/offers\/([^/]+)$/.exec(path);
    if (offerMatch) {
      const offer = MOCK_OFFERS.find((o) => o.offerId === offerMatch[1] && o.status === 'Open');
      return offer ? respond(200, offer) : error(404, 'NOT_FOUND', 'Oferta nie istnieje.');
    }

    if (path === '/categories') return respond(200, { items: MOCK_CATEGORIES });
    if (path === '/skills') return respond(200, { items: MOCK_SKILLS });
  }

  // Endpointu jeszcze nie ma w mocku - widoczne od razu w konsoli i w interfejsie.
  console.warn(`[Mock API] Brak mocka dla ${req.method} ${path}`);
  return error(404, 'NOT_FOUND', `Brak mocka dla ${req.method} ${path}`);
};
