import {
  ApplicationDetailDto,
  ApplicationSummaryDto,
  OfferDto,
  StudentProfileDto,
  StudentProfileRequest,
  UserDto,
} from '../core/models/api.models';
import { MOCK_OFFERS } from './mock-data';

/** Wynik "zapytania" do mocka: kod HTTP + treść. */
export interface MockResult {
  status: number;
  body: unknown;
}

const ok = (body: unknown, status = 200): MockResult => ({ status, body });
const fail = (status: number, code: string, message: string, details: unknown = null): MockResult => ({
  status,
  body: { code, message, details },
});

/**
 * Stan "backendu" w mocku: konto, profil studenta, aplikacje.
 * Trzymany w sessionStorage (do zamknięcia karty), żeby przetrwał odświeżenie strony.
 * To tylko mock - żadne dane nie trafiają na serwer.
 */
interface MockState {
  user: UserDto | null;
  student: StudentProfileDto | null;
  applications: ApplicationSummaryDto[];
}

const KEY = 'mock.db';
const EMPTY: MockState = { user: null, student: null, applications: [] };

function load(): MockState {
  try {
    return { ...EMPTY, ...(JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<MockState>) };
  } catch {
    return { ...EMPTY };
  }
}
const save = (state: MockState) => sessionStorage.setItem(KEY, JSON.stringify(state));
const uid = () => crypto.randomUUID();

const offerByTaskId = (taskId: string): OfferDto | undefined => MOCK_OFFERS.find((o) => o.taskPreview?.taskId === taskId);

function toUser(state: MockState): UserDto | null {
  if (!state.user) return null;
  return {
    ...state.user,
    profileType: state.student ? 'Student' : null,
    profileCompleted: !!state.student?.termsAcceptedAt,
  };
}

// ---- Endpointy ----

/** GET /users/me: przy pierwszym wywołaniu tworzy konto (dane "z tokena Microsoft"). */
export function getMe(): MockResult {
  const state = load();
  state.user ??= {
    userId: uid(),
    email: 'uzytkownik.testowy@example.com',
    firstName: 'Użytkownik',
    lastName: 'Testowy',
    profileType: null,
    profileCompleted: false,
  };
  save(state);
  return ok(toUser(state));
}

export function getStudent(): MockResult {
  const { student } = load();
  return student ? ok(student) : fail(404, 'NOT_FOUND', 'Brak profilu studenta.');
}

/** PUT /students/me: walidacja jak w kontrakcie (imię, nazwisko, termsAccepted = true). */
export function putStudent(body: Partial<StudentProfileRequest> | null): MockResult {
  const details: Record<string, string[]> = {};
  if (!body?.firstName?.trim()) details['firstName'] = ['Imię jest wymagane.'];
  if (!body?.lastName?.trim()) details['lastName'] = ['Nazwisko jest wymagane.'];
  if (body?.termsAccepted !== true) details['termsAccepted'] = ['Wymagana jest akceptacja warunków.'];
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const state = load();
  if (!state.user) return fail(401, 'UNAUTHORIZED', 'Brak konta.');
  state.user = { ...state.user, firstName: body!.firstName!.trim(), lastName: body!.lastName!.trim() };
  state.student = {
    userId: state.user.userId,
    email: state.user.email,
    firstName: state.user.firstName,
    lastName: state.user.lastName,
    university: body!.university?.trim() || null,
    fieldOfStudy: body!.fieldOfStudy?.trim() || null,
    termsAcceptedAt: state.student?.termsAcceptedAt ?? new Date().toISOString(),
  };
  save(state);
  return ok(state.student);
}

/** POST /tasks/{taskId}/applications */
export function applyToTask(taskId: string): MockResult {
  const state = load();
  const offer = offerByTaskId(taskId);
  if (!offer || offer.status !== 'Open') return fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
  if (!state.student?.termsAcceptedAt) return fail(403, 'FORBIDDEN', 'Uzupełnij profil studenta.');
  if (state.applications.some((a) => a.taskId === taskId)) {
    return fail(409, 'ALREADY_APPLIED', 'Student już aplikował na to zadanie.');
  }
  if (offer.applicationLimitReached) {
    return fail(409, 'APPLICATION_LIMIT_REACHED', 'Limit zgłoszeń dla tej oferty został osiągnięty.');
  }
  const application: ApplicationSummaryDto = {
    applicationId: uid(),
    taskId,
    taskTitle: offer.taskPreview!.title,
    offerId: offer.offerId,
    offerTitle: offer.title,
    companyName: offer.employer.companyName,
    status: 'NotStarted',
    appliedAt: new Date().toISOString(),
    startedAt: null,
    endsAt: null,
    submittedAt: null,
    isLate: null,
    submissionId: null,
    invitedToNextStage: false,
    evaluation: null,
  };
  state.applications.push(application);
  save(state);
  return ok(application, 201);
}

/** GET /applications/me (najnowsze pierwsze). */
export function myApplications(): MockResult {
  const items = [...load().applications].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
  return ok({ items, page: 1, pageSize: 20, totalCount: items.length });
}

/** GET /applications/{id}: treść zadania tylko po starcie (tu: dopóki NotStarted jest null). */
export function getApplication(applicationId: string): MockResult {
  const application = load().applications.find((a) => a.applicationId === applicationId);
  if (!application) return fail(404, 'NOT_FOUND', 'Aplikacja nie istnieje.');
  const task = offerByTaskId(application.taskId)!.taskPreview!;
  const detail: ApplicationDetailDto = {
    ...application,
    task: {
      preliminaryDescription: task.preliminaryDescription,
      timeLimitMinutes: task.timeLimitMinutes,
      deadline: task.deadline,
      responseFormat: task.responseFormat,
      maxFileSizeBytes: task.maxFileSizeBytes,
      maxFiles: task.maxFiles,
      passThreshold: task.passThreshold,
    },
    detailedDescription: application.status === 'NotStarted' ? null : 'Pełna treść zadania (mock).',
  };
  return ok(detail);
}
