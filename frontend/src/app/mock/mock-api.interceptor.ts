import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { mergeMap, of, throwError, timer } from 'rxjs';
import { environment } from '../../environments/environment';
import { MOCK_CATEGORIES, MOCK_OFFERS, MOCK_SKILLS, queryOffers } from './mock-data';
import * as db from './mock-db';

/**
 * Mock API: odpowiada na te same adresy co backend (API_CONTRACT.md).
 * Włączany wyłącznie przez environment.useMockApi (zob. app.config.ts).
 * Dane publiczne (oferty) są stałe, a konto/profil/aplikacje żyją w mock-db.ts.
 *
 * Symulacja stanów (parametr w adresie strony, np. http://localhost:4200/oferty?mock=error):
 *   ?mock=error  - błąd serwera (500) dla zapytań GET
 *   ?mock=empty  - pusta lista ofert
 *   ?mock=unapproved - konto pracodawcy niezatwierdzone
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
  const result = (r: db.MockResult) => respond(r.status, r.body);
  const error = (status: number, code: string, message: string) => respond(status, { code, message, details: null });

  const { method } = req;

  // ---- Endpointy publiczne ----
  if (method === 'GET') {
    if (mode === 'error') return error(500, 'INTERNAL_ERROR', 'Błąd serwera (symulacja).');

    if (path === '/offers') {
      const list = queryOffers(req.params);
      return respond(200, mode === 'empty' ? { ...list, items: [], totalCount: 0 } : list);
    }
    const offerMatch = /^\/offers\/([^/]+)$/.exec(path);
    if (offerMatch) {
      // Właściciel (zalogowany pracodawca) widzi też własne oferty Draft i Closed.
      const own = req.headers.get('Authorization') ? db.getOwnOffer(offerMatch[1]) : undefined;
      const offer = own ?? MOCK_OFFERS.find((o) => o.offerId === offerMatch[1] && o.status === 'Open');
      return offer ? respond(200, offer) : error(404, 'NOT_FOUND', 'Oferta nie istnieje.');
    }
    if (path === '/categories') return respond(200, { items: MOCK_CATEGORIES });
    if (path === '/skills') return respond(200, { items: MOCK_SKILLS });
  }

  if (method === 'POST' && path === '/auth/demo') return result(db.startDemo());
  if (method === 'POST' && path === '/auth/demo/reset') {
    if (!req.headers.get('Authorization')?.startsWith('Bearer ')) {
      return error(401, 'UNAUTHORIZED', 'Brak lub nieprawidłowy token.');
    }
    return result(db.resetDemo());
  }

  // ---- Endpointy wymagające zalogowania (token Bearer) ----
  const protectedRoute =
    path === '/users/me' || path === '/students/me' || path === '/students/me/skills' ||
    path === '/employers/me' || path === '/employers/me/logo' || path === '/employers/me/offers' || path === '/employers/me/applications' ||
    path === '/offers' || /^\/offers\/[^/]+\/(publish|task)$/.test(path) || /^\/tasks\/[^/]+(\/rubric)?$/.test(path) ||
    path === '/applications/me' ||
    path.startsWith('/applications/') || path.startsWith('/submissions/') ||
    /^\/tasks\/[^/]+\/applications$/.test(path);
  if (protectedRoute) {
    if (!req.headers.get('Authorization')?.startsWith('Bearer ')) {
      return error(401, 'UNAUTHORIZED', 'Brak lub nieprawidłowy token.');
    }
    if (method === 'GET' && path === '/users/me') return result(db.getMe());
    if (method === 'GET' && path === '/students/me') return result(db.getStudent());
    if (method === 'PUT' && path === '/students/me') return result(db.putStudent(req.body as never));
    // Tworzenie oferty, zadania i rubryki (pracodawca). ?mock=unapproved blokuje tworzenie i publikację.
    const approved = mode !== 'unapproved';
    if (method === 'POST' && path === '/offers') return result(db.createOffer(req.body as never, approved));
    const ownOfferMatch = /^\/offers\/([^/]+)(?:\/(publish|task|close))?$/.exec(path);
    if (ownOfferMatch) {
      const [, offerId, action] = ownOfferMatch;
      if (method === 'PUT' && !action) return result(db.updateOffer(offerId, req.body as never));
      if (method === 'DELETE' && !action) return result(db.deleteOffer(offerId));
      if (method === 'POST' && action === 'publish') return result(db.publishOffer(offerId, approved));
      if (method === 'POST' && action === 'close') return result(db.closeOffer(offerId));
      if (method === 'POST' && action === 'task') return result(db.createTask(offerId, req.body as never));
    }
    const taskMatch = /^\/tasks\/([^/]+)(\/rubric)?$/.exec(path);
    if (taskMatch) {
      const [, taskId, rubric] = taskMatch;
      if (method === 'GET' && !rubric) return result(db.getTask(taskId));
      if (method === 'PUT' && !rubric) return result(db.updateTask(taskId, req.body as never));
      if (method === 'PUT' && rubric) return result(db.putRubric(taskId, req.body as never));
      if (method === 'GET' && rubric) return result(db.getRubric(taskId));
    }
    // ?mock=unapproved: konto pracodawcy czeka na zatwierdzenie (isApproved: false).
    const approval = (r: db.MockResult): db.MockResult =>
      mode === 'unapproved' && r.status === 200 ? { ...r, body: { ...(r.body as object), isApproved: false } } : r;
    if (method === 'GET' && path === '/employers/me/logo') {
      const logo = db.getEmployerLogo();
      if (logo.status !== 200 || typeof logo.body !== 'string') return result(logo);
      const [meta, encoded] = logo.body.split(',');
      const mime = /:(.*?);/.exec(meta)?.[1] ?? 'image/png';
      const binary = atob(encoded);
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return respond(200, new Blob([bytes], { type: mime }));
    }
    if (method === 'PUT' && path === '/employers/me/logo') {
      const file = req.body instanceof FormData ? req.body.get('file') : null;
      return result(db.putEmployerLogo(file instanceof File ? file : null));
    }
    if (method === 'DELETE' && path === '/employers/me/logo') return result(db.deleteEmployerLogo());
    if (method === 'GET' && path === '/employers/me') return result(approval(db.getEmployer()));
    if (method === 'PUT' && path === '/employers/me') return result(approval(db.putEmployer(req.body as never)));
    if (method === 'GET' && path === '/employers/me/applications') {
      if (mode === 'empty') return respond(200, { items: [], page: 1, pageSize: 20, totalCount: 0 });
      const q = req.params;
      return result(
        db.getEmployerApplications(
          q.get('offerId'), q.get('status'), Number(q.get('page')) || 1, Number(q.get('pageSize')) || 20,
          q.get('sort'), q.get('direction'),
        ),
      );
    }
    if (method === 'GET' && path === '/employers/me/offers') {
      if (mode === 'empty') return respond(200, { items: [], page: 1, pageSize: 20, totalCount: 0 });
      const q = req.params;
      return result(db.getEmployerOffers(q.get('status'), Number(q.get('page')) || 1, Number(q.get('pageSize')) || 20));
    }
    // ?mock=empty: brak umiejętności potwierdzonych (pusty stan na ekranie profilu).
    if (method === 'GET' && path === '/students/me/skills') return result(db.getMySkills(mode !== 'empty'));
    if (method === 'PUT' && path === '/students/me/skills') return result(db.putMySkills(req.body as never));
    if (method === 'GET' && path === '/applications/me') return result(db.myApplications());
    const applicationMatch = /^\/applications\/([^/]+)$/.exec(path);
    if (method === 'GET' && applicationMatch) return result(db.getApplication(applicationMatch[1]));
    const startMatch = /^\/applications\/([^/]+)\/start$/.exec(path);
    if (method === 'POST' && startMatch) return result(db.startApplication(startMatch[1]));
    const nextStageMatch = /^\/applications\/([^/]+)\/next-stage$/.exec(path);
    if (method === 'POST' && nextStageMatch) return result(db.setNextStage(nextStageMatch[1], req.body as never));
    const submissionMatch = /^\/applications\/([^/]+)\/submission$/.exec(path);
    if (method === 'POST' && submissionMatch) return result(db.submitSubmission(submissionMatch[1], req.body as FormData));
    if (method === 'GET' && submissionMatch) return result(db.getSubmission(submissionMatch[1]));
    const evaluationMatch = /^\/submissions\/([^/]+)\/evaluation$/.exec(path);
    if (method === 'GET' && evaluationMatch) return result(db.getEvaluation(evaluationMatch[1]));
    if (method === 'POST' && evaluationMatch) return result(db.evaluateSubmission(evaluationMatch[1], req.body as never));
    const attachmentMatch = /^\/submissions\/([^/]+)\/attachments\/([^/]+)$/.exec(path);
    if (method === 'GET' && attachmentMatch) {
      const r = db.getAttachment(attachmentMatch[1], attachmentMatch[2]);
      if (r.status !== 200) return result(r);
      const file = r.body as { fileName: string; contentType: string };
      return respond(200, new Blob([`Przykładowa zawartość pliku (mock): ${file.fileName}`], { type: file.contentType }));
    }
    const applyMatch = /^\/tasks\/([^/]+)\/applications$/.exec(path);
    if (method === 'POST' && applyMatch) return result(db.applyToTask(applyMatch[1]));
  }

  // Endpointu jeszcze nie ma w mocku - widoczne od razu w konsoli i w interfejsie.
  console.warn(`[Mock API] Brak mocka dla ${method} ${path}`);
  return error(404, 'NOT_FOUND', `Brak mocka dla ${method} ${path}`);
};


