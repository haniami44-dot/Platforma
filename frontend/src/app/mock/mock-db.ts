import {
  ApplicationDetailDto,
  ApplicationSummaryDto,
  EmployerOfferDto,
  EmployerProfileDto,
  EmployerProfileRequest,
  EvaluationDto,
  OfferDto,
  StartApplicationResponse,
  SkillLevel,
  StudentProfileDto,
  StudentSkillDto,
  StudentSkillsRequest,
  SubmissionDto,
  StudentProfileRequest,
  UserDto,
} from '../core/models/api.models';
import { MOCK_CATEGORIES, MOCK_EMPLOYER_OFFERS, MOCK_OFFERS, MOCK_SKILLS, toEmployerOffer } from './mock-data';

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
  /** Zgłoszenia i oceny, kluczowane identyfikatorem aplikacji / zgłoszenia. */
  submissions: Record<string, SubmissionDto>;
  evaluations: Record<string, EvaluationDto>;
  /** Umiejętności zadeklarowane przez studenta (StudentSkill). */
  declaredSkills: { skillId: string; declaredLevel: SkillLevel }[];
  /** Profil firmy (konto pracodawcy). Student i pracodawca wzajemnie się wykluczają. */
  employer: EmployerProfileDto | null;
}

const KEY = 'mock.db';
const emptyState = (): MockState => ({
  user: null,
  student: null,
  applications: [],
  submissions: {},
  evaluations: {},
  declaredSkills: [],
  employer: null,
});

/**
 * Przykładowe umiejętności POTWIERDZONE. To tylko dane demonstracyjne "z backendu":
 * logika wyliczania poziomów należy do backendu i nie jest tu odtwarzana.
 */
const MOCK_CONFIRMED: Record<string, { confirmedLevel: SkillLevel; passedTasksCount: number; averageScore: number }> = {
  Python: { confirmedLevel: 2, passedTasksCount: 3, averageScore: 78.5 },
  SQL: { confirmedLevel: 1, passedTasksCount: 1, averageScore: 66.67 },
};

/** Mock "pracodawcy": ocena pojawia się automatycznie tyle ms po wysłaniu rozwiązania. */
export const MOCK_EVALUATION_DELAY_MS = 15_000;
/** Poziomy wybrane przez "pracodawcę" dla kolejnych kryteriów (0-3). */
const MOCK_LEVELS = [3, 2, 2, 1];

function load(): MockState {
  try {
    const stored = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<MockState>;
    return { ...emptyState(), ...stored };
  } catch {
    return emptyState();
  }
}
const save = (state: MockState) => sessionStorage.setItem(KEY, JSON.stringify(state));
const uid = () => crypto.randomUUID();

const offerByTaskId = (taskId: string): OfferDto | undefined => MOCK_OFFERS.find((o) => o.taskPreview?.taskId === taskId);

function toUser(state: MockState): UserDto | null {
  if (!state.user) return null;
  return {
    ...state.user,
    profileType: state.student ? 'Student' : state.employer ? 'Employer' : null,
    profileCompleted: state.employer ? true : !!state.student?.termsAcceptedAt,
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

/** GET /students/me/skills: umiejętności z poziomem deklarowanym i/lub potwierdzonym. */
export function getMySkills(withConfirmed = true): MockResult {
  const { declaredSkills } = load();
  const confirmed = withConfirmed ? MOCK_CONFIRMED : {};
  const items: StudentSkillDto[] = MOCK_SKILLS.flatMap((skill) => {
    const declared = declaredSkills.find((d) => d.skillId === skill.skillId);
    const conf = confirmed[skill.name];
    if (!declared && !conf) return [];
    return [
      {
        skillId: skill.skillId,
        name: skill.name,
        category: MOCK_CATEGORIES.find((c) => c.categoryId === skill.categoryId)?.name ?? '',
        declaredLevel: declared?.declaredLevel ?? null,
        confirmedLevel: conf?.confirmedLevel ?? null,
        passedTasksCount: conf?.passedTasksCount ?? null,
        averageScore: conf?.averageScore ?? null,
      },
    ];
  });
  return ok({ items });
}

/** PUT /students/me/skills: zastępuje listę deklarowanych umiejętności (poziomy 0-3). */
export function putMySkills(body: Partial<StudentSkillsRequest> | null): MockResult {
  const items = body?.items;
  if (!Array.isArray(items)) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.');
  const seen = new Set<string>();
  for (const item of items) {
    if (!MOCK_SKILLS.some((s) => s.skillId === item.skillId) || seen.has(item.skillId)) {
      return fail(400, 'VALIDATION_ERROR', 'Niepoprawna lista umiejętności.', { skillId: [item.skillId] });
    }
    if (![0, 1, 2, 3].includes(item.declaredLevel)) {
      return fail(400, 'VALIDATION_ERROR', 'Poziom musi mieścić się w zakresie 0–3.', { declaredLevel: [item.skillId] });
    }
    seen.add(item.skillId);
  }
  const state = load();
  state.declaredSkills = items.map((i) => ({ skillId: i.skillId, declaredLevel: i.declaredLevel }));
  save(state);
  return getMySkills();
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
  if (state.employer) return fail(409, 'PROFILE_TYPE_CONFLICT', 'To konto ma już profil pracodawcy.');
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

// ---- Pracodawca ----

export function getEmployer(): MockResult {
  const { employer } = load();
  return employer ? ok(employer) : fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
}

/** PUT /employers/me: wymagane nazwa firmy oraz imię i nazwisko rekrutera; `isApproved` tylko do odczytu. */
export function putEmployer(body: Partial<EmployerProfileRequest> | null): MockResult {
  const details: Record<string, string[]> = {};
  if (!body?.companyName?.trim()) details['companyName'] = ['Nazwa firmy jest wymagana.'];
  if (!body?.recruiterFirstName?.trim()) details['recruiterFirstName'] = ['Imię jest wymagane.'];
  if (!body?.recruiterLastName?.trim()) details['recruiterLastName'] = ['Nazwisko jest wymagane.'];
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const state = load();
  if (!state.user) return fail(401, 'UNAUTHORIZED', 'Brak konta.');
  if (state.student) return fail(409, 'PROFILE_TYPE_CONFLICT', 'To konto ma już profil studenta.');
  state.employer = {
    userId: state.user.userId,
    email: state.user.email,
    companyName: body!.companyName!.trim(),
    companyDescription: body!.companyDescription?.trim() || null,
    industry: body!.industry?.trim() || null,
    recruiterFirstName: body!.recruiterFirstName!.trim(),
    recruiterLastName: body!.recruiterLastName!.trim(),
    // W MVP backend zatwierdza konta ręcznie; w mocku konto jest zatwierdzone.
    isApproved: state.employer?.isApproved ?? true,
  };
  save(state);
  return ok(state.employer);
}

/** GET /employers/me/offers: oferty pracodawcy we wszystkich statusach (filtr `status`, paginacja). */
export function getEmployerOffers(status: string | null, page = 1, pageSize = 20): MockResult {
  const { employer } = load();
  if (!employer) return fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
  const filtered = MOCK_EMPLOYER_OFFERS.filter((o) => !status || o.status === status)
    .map(toEmployerOffer)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const items: EmployerOfferDto[] = filtered.slice((page - 1) * pageSize, page * pageSize);
  return ok({ items, page, pageSize, totalCount: filtered.length });
}

/** GET /offers/{id} dla właściciela: także oferty Draft i Closed (nazwa firmy z profilu pracodawcy). */
export function getOwnOffer(offerId: string): OfferDto | undefined {
  const { employer } = load();
  const offer = employer ? MOCK_EMPLOYER_OFFERS.find((o) => o.offerId === offerId) : undefined;
  return offer && employer ? { ...offer, employer: { companyName: employer.companyName } } : undefined;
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
  const state = load();
  settleEvaluations(state);
  const items = [...state.applications].sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
  return ok({ items, page: 1, pageSize: 20, totalCount: items.length });
}

/** Wzór z API_CONTRACT.md (sekcja 9): wynik = suma( waga * poziom / 3 ), zaokrąglony do 2 miejsc. */
function evaluate(offer: OfferDto, submission: SubmissionDto): EvaluationDto {
  const task = offer.taskPreview!;
  const criteria = [...task.rubricPreview]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c, i) => {
      const levelNumber = MOCK_LEVELS[i % MOCK_LEVELS.length] as 0 | 1 | 2 | 3;
      return {
        criterionId: c.criterionId,
        name: c.name,
        weight: c.weight,
        levelNumber,
        levelDescription: c.levels.find((l) => l.levelNumber === levelNumber)!.description,
        contribution: Math.round(((c.weight * levelNumber) / 3) * 100) / 100,
        // Komentarz jest opcjonalny - w mocku pomijamy go dla ostatniego kryterium.
        comment: i < task.rubricPreview.length - 1 ? 'Komentarz rekrutera do tego kryterium (mock).' : null,
      };
    });
  const percentageResult = Math.round(criteria.reduce((sum, c) => sum + c.contribution, 0) * 100) / 100;
  return {
    evaluationId: uid(),
    submissionId: submission.submissionId,
    percentageResult,
    isPassed: percentageResult >= task.passThreshold,
    passThreshold: task.passThreshold,
    feedback: 'Dziękujemy za rozwiązanie! Ogólna informacja zwrotna od rekrutera (mock).',
    evaluatedAt: new Date().toISOString(),
    criteria,
  };
}

/** Symuluje pracodawcę: ocenia zgłoszenia starsze niż MOCK_EVALUATION_DELAY_MS. */
function settleEvaluations(state: MockState): void {
  let changed = false;
  for (const app of state.applications) {
    const submission = state.submissions[app.applicationId];
    if (app.status !== 'SubmittedForReview' || !submission) continue;
    if (Date.now() - Date.parse(submission.submittedAt) < MOCK_EVALUATION_DELAY_MS) continue;
    const evaluation = evaluate(offerByTaskId(app.taskId)!, submission);
    state.evaluations[submission.submissionId] = evaluation;
    app.status = 'ProcessFinished';
    app.evaluation = { percentageResult: evaluation.percentageResult, isPassed: evaluation.isPassed };
    // Zaproszenie do kolejnego etapu jest niezależne od wyniku; w mocku zapraszamy osoby, które zaliczyły.
    app.invitedToNextStage = evaluation.isPassed;
    changed = true;
  }
  if (changed) save(state);
}

/** POST /applications/{id}/start: ustawia startedAt i endsAt (liczone przez "serwer"). */
export function startApplication(applicationId: string): MockResult {
  const state = load();
  const app = state.applications.find((a) => a.applicationId === applicationId);
  if (!app) return fail(404, 'NOT_FOUND', 'Aplikacja nie istnieje.');
  if (app.status !== 'NotStarted') return fail(409, 'INVALID_APPLICATION_STATE', 'Zadanie zostało już rozpoczęte.');
  const task = offerByTaskId(app.taskId)!.taskPreview!;
  const now = Date.now();
  app.status = 'InProgress';
  app.startedAt = new Date(now).toISOString();
  app.endsAt = new Date(now + task.timeLimitMinutes * 60_000).toISOString();
  save(state);
  const response: StartApplicationResponse = {
    applicationId,
    status: app.status,
    startedAt: app.startedAt,
    endsAt: app.endsAt,
    detailedDescription: detailedDescription(app.taskTitle),
  };
  return ok(response);
}

const detailedDescription = (title: string) =>
  `Pełna treść zadania „${title}” (mock).\n\n1. Zapoznaj się z materiałami i wymaganiami.\n2. Wykonaj zadanie zgodnie z opisem wstępnym.\n3. Prześlij rozwiązanie w dozwolonych formatach przed upływem czasu.`;

/** POST /applications/{id}/submission (multipart): walidacja jak w kontrakcie, sekcja 6. */
export function submitSubmission(applicationId: string, form: FormData | null): MockResult {
  const state = load();
  const app = state.applications.find((a) => a.applicationId === applicationId);
  if (!app) return fail(404, 'NOT_FOUND', 'Aplikacja nie istnieje.');
  if (state.submissions[applicationId]) return fail(409, 'SUBMISSION_ALREADY_EXISTS', 'Zgłoszenie zostało już wysłane.');
  if (app.status !== 'InProgress') return fail(409, 'INVALID_APPLICATION_STATE', 'Zadanie nie jest w realizacji.');

  const task = offerByTaskId(app.taskId)!.taskPreview!;
  const description = String(form?.get('description') ?? '').trim();
  const link = String(form?.get('link') ?? '').trim();
  const files = (form?.getAll('files') ?? []).filter((f): f is File => f instanceof File);

  const details: Record<string, string[]> = {};
  if (!description && !link && files.length === 0) details['submission'] = ['Dodaj plik, link lub odpowiedź tekstową.'];
  if (files.length > task.maxFiles) details['files'] = [`Maksymalnie ${task.maxFiles} pliki.`];
  if (link && !/^https?:\/\/\S+$/i.test(link)) details['link'] = ['Podaj poprawny adres (http lub https).'];
  if (description.length > 10_000) details['description'] = ['Odpowiedź jest zbyt długa.'];
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  for (const file of files) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!task.responseFormat.includes(ext as never)) {
      return fail(415, 'UNSUPPORTED_FILE_TYPE', 'Niedozwolony format pliku.', { fileName: file.name });
    }
    if (file.size > task.maxFileSizeBytes) {
      return fail(413, 'FILE_TOO_LARGE', 'Plik przekracza limit rozmiaru.', { fileName: file.name });
    }
  }

  const submittedAt = new Date();
  const submission: SubmissionDto = {
    submissionId: uid(),
    applicationId,
    description: description || null,
    link: link || null,
    submittedAt: submittedAt.toISOString(),
    isLate: submittedAt.getTime() > Date.parse(app.endsAt!),
    status: 'SubmittedForReview',
    attachments: files.map((f) => ({
      attachmentId: uid(),
      fileName: f.name,
      contentType: f.type || 'application/octet-stream',
      fileSizeBytes: f.size,
    })),
  };
  state.submissions[applicationId] = submission;
  app.status = 'SubmittedForReview';
  app.submittedAt = submission.submittedAt;
  app.isLate = submission.isLate;
  app.submissionId = submission.submissionId;
  save(state);
  return ok(submission, 201);
}

/** GET /applications/{id}/submission */
export function getSubmission(applicationId: string): MockResult {
  const submission = load().submissions[applicationId];
  return submission ? ok(submission) : fail(404, 'NOT_FOUND', 'Zgłoszenie nie istnieje.');
}

/** GET /submissions/{id}/evaluation */
export function getEvaluation(submissionId: string): MockResult {
  const state = load();
  settleEvaluations(state);
  const evaluation = state.evaluations[submissionId];
  return evaluation ? ok(evaluation) : fail(404, 'NOT_FOUND', 'Ocena nie jest jeszcze dostępna.');
}

/** GET /applications/{id}: treść zadania tylko po starcie (przed startem null). */
export function getApplication(applicationId: string): MockResult {
  const state = load();
  settleEvaluations(state);
  const application = state.applications.find((a) => a.applicationId === applicationId);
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
    detailedDescription: application.status === 'NotStarted' ? null : detailedDescription(application.taskTitle),
  };
  return ok(detail);
}

