import {
  ApplicationDetailDto,
  ApplicationStatus,
  ApplicationSummaryDto,
  EmployerApplicationDto,
  EmployerOfferDto,
  EmployerProfileDto,
  EvaluationRequest,
  EmployerProfileRequest,
  OfferRequest,
  RubricCriterionPreviewDto,
  RubricCriterionRequest,
  RubricRequest,
  TaskOwnerDto,
  TaskPreviewDto,
  TaskRequest,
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
  /** Data URL logo firmy. Osobno od profilu, tak jak plik po stronie API. */
  companyLogo: string | null;
  /** Oferty pracodawcy (null = jeszcze nie zasiane danymi przykładowymi) i szczegółowe treści zadań. */
  employerOffers: OfferDto[] | null;
  taskDetails: Record<string, string>;
  /** Zgłoszenia studentów do ofert pracodawcy (null = jeszcze nie zasiane danymi przykładowymi). */
  employerApplications: MockEmployerApplication[] | null;
  /** Własna kopia konta demonstracyjnego w tej karcie przeglądarki. */
  demo: boolean;
}

/** Zgłoszenie studenta widziane przez pracodawcę (dane przykładowe + efekt oceniania w mocku). */
interface MockEmployerApplication {
  applicationId: string;
  student: { firstName: string; lastName: string; email: string };
  offerId: string;
  taskId: string;
  status: ApplicationStatus;
  appliedAt: string;
  startedAt: string | null;
  endsAt: string | null;
  submission: SubmissionDto | null;
  evaluation: EvaluationDto | null;
  invitedToNextStage: boolean;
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
  companyLogo: null,
  employerOffers: null,
  taskDetails: {},
  employerApplications: null,
  demo: false,
});

/**
 * Przykładowe umiejętności POTWIERDZONE. To tylko dane demonstracyjne "z backendu":
 * logika wyliczania poziomów należy do backendu i nie jest tu odtwarzana.
 */
const MOCK_CONFIRMED: Record<string, { averageScore: number; tasks: { taskId: string; title: string; score: number }[] }> = {
  Python: {
    averageScore: 72.25,
    tasks: [
      { taskId: 'task-python-1', title: 'Zadanie 1', score: 66.7 },
      { taskId: 'task-python-2', title: 'Zadanie 2', score: 77.8 },
    ],
  },
  SQL: {
    averageScore: 66.67,
    tasks: [{ taskId: 'task-sql-1', title: 'Zadanie 3', score: 66.67 }],
  },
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
    isDemo: state.demo,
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

/** POST /auth/demo: własna kopia firmy w tej karcie. Nie przyjmuje e-maila ani hasła. */
export function startDemo(): MockResult {
  const state = load();
  if (state.student) return fail(409, 'PROFILE_TYPE_CONFLICT', 'To konto ma już profil kandydata.');
  if (state.employer && !state.demo) return fail(409, 'DEMO_REQUIRES_LOGOUT', 'Wyloguj się, aby otworzyć konto demonstracyjne.');
  return applyDemo(state);
}

/** POST /auth/demo/reset: przywraca przykładowe oferty tylko tej kopii. */
export function resetDemo(): MockResult {
  const state = load();
  if (!state.demo || !state.employer) return fail(403, 'FORBIDDEN', 'To konto nie jest demonstracyjne.');
  return applyDemo(state);
}

function applyDemo(state: MockState): MockResult {
  const userId = state.user?.userId ?? uid();
  const email = `demo-${userId}@demo.jobproof.invalid`;
  state.demo = true;
  state.student = null;
  state.user = {
    userId,
    email,
    firstName: 'Ewa',
    lastName: 'Demowska',
    profileType: 'Employer',
    profileCompleted: true,
    isDemo: true,
  };
  state.employer = {
    userId,
    email,
    companyName: 'Firma DEMO',
    companyDescription: 'Fikcyjne konto do testów rekrutera. Dane kandydatów są przykładowe.',
    industry: 'Usługi edukacyjne',
    recruiterFirstName: 'Ewa',
    recruiterLastName: 'Demowska',
    isApproved: true,
    hasLogo: false,
  };
  state.companyLogo = null;
  state.employerOffers = null;
  state.taskDetails = {};
  state.employerApplications = null;
  save(state);
  return { status: 204, body: null };
}

export function getStudent(): MockResult {
  const { student } = load();
  return student ? ok(student) : fail(404, 'NOT_FOUND', 'Brak profilu kandydata.');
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
        averageScore: conf?.averageScore ?? null,
        evaluatedTasksCount: conf?.tasks.length ?? 0,
        tasks: conf?.tasks ?? [],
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
  const state = load();
  return state.employer ? ok(employerView(state)) : fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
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
  if (state.student) return fail(409, 'PROFILE_TYPE_CONFLICT', 'To konto ma już profil kandydata.');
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
    hasLogo: !!state.companyLogo,
  };
  save(state);
  return ok(employerView(state));
}

const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function employerView(state: MockState): EmployerProfileDto {
  return { ...state.employer!, hasLogo: !!state.companyLogo };
}

/** PUT /employers/me/logo: PNG, JPG lub WebP do 1 MB. Treść pliku sprawdza backend; mock sprawdza typ i rozmiar. */
export function putEmployerLogo(file: { size: number; type: string } | null): MockResult {
  const state = load();
  if (!state.employer) return fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
  if (!file || file.size <= 0) return fail(400, 'VALIDATION_ERROR', 'Wybierz plik logo.', { file: ['Wybierz plik logo.'] });
  if (file.size > 1024 * 1024) return fail(400, 'FILE_TOO_LARGE', 'Logo może mieć najwyżej 1 MB.');
  if (file.type !== 'image/png' && file.type !== 'image/jpeg' && file.type !== 'image/webp') {
    return fail(400, 'UNSUPPORTED_FILE_TYPE', 'Logo musi być plikiem PNG, JPG albo WebP.');
  }
  state.companyLogo = TINY_PNG;
  state.employer = { ...state.employer, hasLogo: true };
  save(state);
  return { status: 204, body: null };
}

export function getEmployerLogo(): MockResult {
  const state = load();
  if (!state.employer || !state.companyLogo) return fail(404, 'NOT_FOUND', 'Brak logo firmy.');
  return ok(state.companyLogo);
}

export function deleteEmployerLogo(): MockResult {
  const state = load();
  if (!state.employer) return fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
  if (!state.companyLogo) return fail(404, 'NOT_FOUND', 'Brak logo firmy.');
  state.companyLogo = null;
  state.employer = { ...state.employer, hasLogo: false };
  save(state);
  return { status: 204, body: null };
}

/** GET /employers/me/offers: oferty pracodawcy we wszystkich statusach (filtr `status`, paginacja). */
export function getEmployerOffers(status: string | null, page = 1, pageSize = 20): MockResult {
  const state = load();
  if (!state.employer) return fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
  const apps = employerApps(state);
  const filtered = ownOffers(state).filter((o) => !status || o.status === status)
    .map((o) => ({
      ...toEmployerOffer(o),
      // Liczba zgłoszeń do oceny wynika z aktualnych aplikacji (maleje po wystawieniu oceny).
      toReviewCount: apps.filter((a) => a.offerId === o.offerId && a.status === 'SubmittedForReview').length,
    }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const items: EmployerOfferDto[] = filtered.slice((page - 1) * pageSize, page * pageSize);
  return ok({ items, page, pageSize, totalCount: filtered.length });
}

/** GET /offers/{id} dla właściciela: także oferty Draft i Closed (nazwa firmy z profilu pracodawcy). */
export function getOwnOffer(offerId: string): OfferDto | undefined {
  const state = load();
  const offer = state.employer ? ownOffers(state).find((o) => o.offerId === offerId) : undefined;
  return offer && state.employer ? { ...offer, employer: { companyName: state.employer.companyName } } : undefined;
}

// ---- Tworzenie oferty, zadania i rubryki (pracodawca) ----

/** Oferty pracodawcy: przy pierwszym użyciu kopia danych przykładowych, potem edytowalna. */
function ownOffers(state: MockState): OfferDto[] {
  state.employerOffers ??= structuredClone(MOCK_EMPLOYER_OFFERS);
  return state.employerOffers;
}

const FORMATS = [
  'pdf', 'docx', 'xlsx', 'pptx', 'png', 'jpg', 'zip', 'txt',
  'py', 'cs', 'java', 'js', 'ts', 'sql', 'ipynb', 'csv', 'md', 'json',
];
const BLOCKED_FORMATS = ['exe', 'dll', 'bat', 'cmd', 'com', 'scr', 'msi', 'ps1', 'sh', 'jar', 'bin', 'app'];
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0;

function validateOffer(b: Partial<OfferRequest> | null): Record<string, string[]> {
  const d: Record<string, string[]> = {};
  if (!text(b?.title)) d['title'] = ['Tytuł jest wymagany.'];
  if (!text(b?.position)) d['position'] = ['Stanowisko jest wymagane.'];
  if (!text(b?.description)) d['description'] = ['Opis jest wymagany.'];
  if (!text(b?.city)) d['city'] = ['Lokalizacja jest wymagana.'];
  if (!['Remote', 'Hybrid', 'OnSite'].includes(b?.workMode as string)) d['workMode'] = ['Wybierz tryb pracy.'];
  if (!['FullTime', 'PartTime', 'Internship'].includes(b?.workDimension as string)) d['workDimension'] = ['Wybierz wymiar pracy.'];
  const limit = b?.applicationLimit;
  if (limit != null && !(Number.isInteger(limit) && limit > 0)) d['applicationLimit'] = ['Limit musi być dodatnią liczbą całkowitą.'];
  if (b?.categoryId && !MOCK_CATEGORIES.some((c) => c.categoryId === b.categoryId)) d['categoryId'] = ['Nieznana kategoria.'];
  if (b?.skillIds && b.skillIds.some((id) => !MOCK_SKILLS.some((skill) => skill.skillId === id))) {
    d['skillIds'] = ['Niektóre umiejętności nie istnieją.'];
  }
  return d;
}

function validateTask(b: Partial<TaskRequest> | null): Record<string, string[]> {
  const d: Record<string, string[]> = {};
  if (!text(b?.title)) d['title'] = ['Tytuł zadania jest wymagany.'];
  if (!text(b?.preliminaryDescription)) d['preliminaryDescription'] = ['Opis wstępny jest wymagany.'];
  if (!text(b?.detailedDescription)) d['detailedDescription'] = ['Treść zadania jest wymagana.'];
  const pass = b?.passThreshold;
  if (typeof pass !== 'number' || pass < 0 || pass > 100) d['passThreshold'] = ['Próg musi mieścić się w zakresie 0–100.'];
  const minutes = b?.timeLimitMinutes;
  if (!(Number.isInteger(minutes) && (minutes as number) > 0)) d['timeLimitMinutes'] = ['Limit czasu musi być dodatni.'];
  if (b?.deadline != null && Number.isNaN(Date.parse(b.deadline))) d['deadline'] = ['Niepoprawny termin.'];
  const formats = b?.responseFormat;
  if (Array.isArray(formats) && formats.some((f) => BLOCKED_FORMATS.includes(f))) {
    d['responseFormat'] = ['Pliki wykonywalne są niedozwolone.'];
  } else if (!Array.isArray(formats) || formats.length === 0 || formats.some((f) => !FORMATS.includes(f))) {
    d['responseFormat'] = ['Wybierz co najmniej jeden dozwolony format.'];
  }
  const size = b?.maxFileSizeBytes;
  if (typeof size !== 'number' || size < 1 || size > 10_485_760) d['maxFileSizeBytes'] = ['Limit pliku: od 1 do 10485760 bajtów.'];
  const skills = b?.skillIds;
  if (!Array.isArray(skills) || skills.length === 0 || skills.some((id) => !MOCK_SKILLS.some((s) => s.skillId === id))) {
    d['skillIds'] = ['Wybierz co najmniej jedną umiejętność z listy.'];
  }
  return d;
}

/** Wspólna reguła rubryki (PUT rubryki i publikacja): niepusta, 4 poziomy 0-3, pełne opisy, suma wag 100. */
function rubricProblem(criteria: RubricCriterionRequest[] | RubricCriterionPreviewDto[] | undefined): string | null {
  if (!Array.isArray(criteria) || criteria.length === 0) return 'Rubryka musi mieć co najmniej jedno kryterium.';
  for (const c of criteria) {
    if (!text(c.name) || !text(c.description)) return 'Każde kryterium musi mieć nazwę i opis.';
    const numbers = (c.levels ?? []).map((l) => l.levelNumber).sort();
    if (numbers.length !== 4 || numbers.some((n, i) => n !== i) || c.levels.some((l) => !text(l.description))) {
      return 'Każde kryterium musi mieć dokładnie 4 opisane poziomy (0–3).';
    }
    if (!(typeof c.weight === 'number' && c.weight > 0)) return 'Waga kryterium musi być większa od zera.';
  }
  if (criteria.reduce((sum, c) => sum + c.weight, 0) !== 100) return 'Suma wag kryteriów musi wynosić 100.';
  return null;
}

/** Publikacja: każdy skill zadania jest na co najmniej jednym kryterium. Null nie pokrywa żadnego skillu. */
function skillCoverage(task: TaskPreviewDto): string | null {
  if (task.rubricPreview.some((criterion) => criterion.skillId && !task.skills.some((skill) => skill.skillId === criterion.skillId))) {
    return 'Kryterium ma przypisaną umiejętność spoza zadania.';
  }
  const missing = task.skills.filter((skill) => !task.rubricPreview.some((criterion) => criterion.skillId === skill.skillId));
  return missing.length === 0
    ? null
    : `Przypisz każdą wymaganą umiejętność do co najmniej jednego kryterium: ${missing.map((skill) => skill.name).join(', ')}.`;
}

function findTask(state: MockState, taskId: string): { offer: OfferDto; task: TaskPreviewDto } | undefined {
  for (const offer of ownOffers(state)) {
    if (offer.taskPreview?.taskId === taskId) return { offer, task: offer.taskPreview };
  }
  return undefined;
}

const toOwnerTask = (state: MockState, task: TaskPreviewDto): TaskOwnerDto => ({
  ...task,
  detailedDescription: state.taskDetails[task.taskId] ?? detailedDescription(task.title),
});

function taskFromRequest(taskId: string, body: TaskRequest, rubric: RubricCriterionPreviewDto[]): TaskPreviewDto {
  return {
    taskId,
    title: body.title.trim(),
    preliminaryDescription: body.preliminaryDescription.trim(),
    timeLimitMinutes: body.timeLimitMinutes,
    deadline: body.deadline,
    responseFormat: body.responseFormat,
    maxFileSizeBytes: body.maxFileSizeBytes,
    maxFiles: 3,
    passThreshold: body.passThreshold,
    skills: skillSummaries(body.skillIds ?? []),
    rubricPreview: rubric,
  };
}

function skillSummaries(ids: string[]): TaskPreviewDto['skills'] {
  const selected = new Set(ids);
  return MOCK_SKILLS.filter((skill) => selected.has(skill.skillId))
    .map(({ skillId, name }) => ({ skillId, name }));
}

const requireApproved = (state: MockState, approved: boolean): MockResult | null =>
  !state.employer
    ? fail(403, 'FORBIDDEN', 'Brak profilu pracodawcy.')
    : !state.employer.isApproved || !approved
      ? fail(403, 'FORBIDDEN', 'Konto pracodawcy nie zostało jeszcze zatwierdzone.')
      : null;

/** POST /offers: tworzy ofertę w statusie Draft (tylko zatwierdzony pracodawca). */
export function createOffer(body: Partial<OfferRequest> | null, approved = true): MockResult {
  const state = load();
  const denied = requireApproved(state, approved);
  if (denied) return denied;
  const details = validateOffer(body);
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const b = body as OfferRequest;
  const category = MOCK_CATEGORIES.find((c) => c.categoryId === b.categoryId);
  const offer: OfferDto = {
    offerId: uid(),
    title: b.title.trim(),
    description: b.description.trim(),
    position: b.position.trim(),
    city: b.city.trim(),
    workMode: b.workMode,
    workDimension: b.workDimension,
    status: 'Draft',
    applicationLimit: b.applicationLimit ?? null,
    applicationsCount: 0,
    applicationLimitReached: false,
    createdAt: new Date().toISOString(),
    employer: { companyName: state.employer!.companyName },
    category: category ? { categoryId: category.categoryId, name: category.name } : null,
    draftSkillIds: b.skillIds ?? [],
    taskPreview: null,
  };
  ownOffers(state).push(offer);
  save(state);
  return ok(offer, 201);
}

/** PUT /offers/{id}: edycja własnej oferty (w mocku tylko szkic). */
export function updateOffer(offerId: string, body: Partial<OfferRequest> | null): MockResult {
  const state = load();
  const offer = state.employer ? ownOffers(state).find((o) => o.offerId === offerId) : undefined;
  if (!offer) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  if (offer.status !== 'Draft') return fail(409, 'INVALID_APPLICATION_STATE', 'Opublikowanej oferty nie można edytować.');
  const details = validateOffer(body);
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const b = body as OfferRequest;
  const category = MOCK_CATEGORIES.find((c) => c.categoryId === b.categoryId);
  Object.assign(offer, {
    title: b.title.trim(),
    description: b.description.trim(),
    position: b.position.trim(),
    city: b.city.trim(),
    workMode: b.workMode,
    workDimension: b.workDimension,
    applicationLimit: b.applicationLimit ?? null,
    category: category ? { categoryId: category.categoryId, name: category.name } : null,
  });
  const selectedSkills = b.skillIds;
  if (selectedSkills) {
    if (offer.taskPreview) {
      offer.taskPreview.skills = skillSummaries(selectedSkills);
      offer.taskPreview.rubricPreview = offer.taskPreview.rubricPreview.map((criterion) =>
        criterion.skillId && !selectedSkills.includes(criterion.skillId) ? { ...criterion, skillId: null } : criterion);
    } else {
      offer.draftSkillIds = selectedSkills;
    }
  }
  save(state);
  return ok(offer);
}

/** POST /offers/{id}/task: jedno zadanie na ofertę (409 TASK_ALREADY_EXISTS). */
export function createTask(offerId: string, body: Partial<TaskRequest> | null): MockResult {
  const state = load();
  const offer = state.employer ? ownOffers(state).find((o) => o.offerId === offerId) : undefined;
  if (!offer) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  if (offer.taskPreview) return fail(409, 'TASK_ALREADY_EXISTS', 'Ta oferta ma już zadanie.');
  const request = body && { ...body, skillIds: body.skillIds ?? offer.draftSkillIds };
  const details = validateTask(request);
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const b = request as TaskRequest;
  const taskId = uid();
  offer.taskPreview = taskFromRequest(taskId, b, []);
  offer.draftSkillIds = [];
  state.taskDetails[taskId] = b.detailedDescription.trim();
  save(state);
  return ok(toOwnerTask(state, offer.taskPreview), 201);
}

/** GET /tasks/{id} dla właściciela (z szczegółową treścią). */
export function getTask(taskId: string): MockResult {
  const state = load();
  const found = state.employer ? findTask(state, taskId) : undefined;
  return found ? ok(toOwnerTask(state, found.task)) : fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
}

/** PUT /tasks/{id}: edycja zadania (w mocku tylko dla szkicu oferty). Rubryka zostaje bez zmian. */
export function updateTask(taskId: string, body: Partial<TaskRequest> | null): MockResult {
  const state = load();
  const found = state.employer ? findTask(state, taskId) : undefined;
  if (!found) return fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
  if (found.offer.status !== 'Draft') return fail(409, 'INVALID_APPLICATION_STATE', 'Zadania opublikowanej oferty nie można edytować.');
  const request = body && { ...body, skillIds: body.skillIds ?? found.task.skills.map((skill) => skill.skillId) };
  const details = validateTask(request);
  if (Object.keys(details).length > 0) return fail(400, 'VALIDATION_ERROR', 'Niepoprawne dane.', details);

  const b = request as TaskRequest;
  found.offer.taskPreview = taskFromRequest(taskId, b, found.task.rubricPreview);
  state.taskDetails[taskId] = b.detailedDescription.trim();
  save(state);
  return ok(toOwnerTask(state, found.offer.taskPreview));
}

/** PUT /tasks/{id}/rubric: zastępuje rubrykę (walidacja jak w kontrakcie, sekcja 8). */
export function putRubric(taskId: string, body: Partial<RubricRequest> | null): MockResult {
  const state = load();
  const found = state.employer ? findTask(state, taskId) : undefined;
  if (!found) return fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
  if (found.offer.status !== 'Draft') return fail(409, 'INVALID_APPLICATION_STATE', 'Rubryki opublikowanej oferty nie można edytować.');
  const problem = rubricProblem(body?.criteria);
  if (problem) return fail(400, 'VALIDATION_ERROR', problem, { criteria: [problem] });
  for (const [index, criterion] of body!.criteria!.entries()) {
    if (criterion.skillId && !found.task.skills.some((skill) => skill.skillId === criterion.skillId)) {
      return fail(400, 'VALIDATION_ERROR', 'Umiejętność musi należeć do tego zadania.', {
        [`criteria[${index}].skillId`]: ['Umiejętność musi należeć do tego zadania.'],
      });
    }
  }

  found.task.rubricPreview = body!.criteria!.map((c, i) => ({
    criterionId: uid(),
    name: c.name.trim(),
    description: c.description.trim(),
    weight: c.weight,
    sortOrder: i + 1,
    skillId: c.skillId ?? null,
    levels: [...c.levels].sort((a, b) => a.levelNumber - b.levelNumber).map((l) => ({ levelNumber: l.levelNumber, description: l.description.trim() })),
  }));
  save(state);
  return ok({ taskId, criteria: found.task.rubricPreview });
}

/** POST /offers/{id}/publish: Draft -> Open, wymaga kompletnego zadania, rubryki i zatwierdzonego konta. */
export function publishOffer(offerId: string, approved = true): MockResult {
  const state = load();
  const denied = requireApproved(state, approved);
  if (denied) return denied;
  const offer = ownOffers(state).find((o) => o.offerId === offerId);
  if (!offer) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  if (offer.status !== 'Draft') return fail(409, 'INVALID_APPLICATION_STATE', 'Ta oferta nie jest szkicem.');
  const task = offer.taskPreview;
  const problem = !task
    ? 'Oferta musi mieć zadanie.'
    : task.skills.length === 0
      ? 'Zadanie musi mieć co najmniej jedną umiejętność.'
      : rubricProblem(task.rubricPreview);
  if (problem || !task) return fail(400, 'VALIDATION_ERROR', problem ?? 'Oferta musi mieć zadanie.', { offer: [problem ?? 'Oferta musi mieć zadanie.'] });
  const coverage = skillCoverage(task);
  if (coverage) return fail(409, 'INVALID_APPLICATION_STATE', coverage);
  offer.status = 'Open';
  save(state);
  return ok(offer);
}

/** POST /offers/{id}/close: zamyka ofertę. Zgłoszenia zostają. */
export function closeOffer(offerId: string): MockResult {
  const state = load();
  const offer = state.employer ? ownOffers(state).find((o) => o.offerId === offerId) : undefined;
  if (!offer) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  offer.status = 'Closed';
  save(state);
  return ok(offer);
}

/** DELETE /offers/{id}: tylko bez zgłoszeń. */
export function deleteOffer(offerId: string): MockResult {
  const state = load();
  if (!state.employer) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  const offers = ownOffers(state);
  const index = offers.findIndex((o) => o.offerId === offerId);
  if (index < 0) return fail(404, 'NOT_FOUND', 'Oferta nie istnieje.');
  const applications = Math.max(
    offers[index].applicationsCount,
    employerApps(state).filter((a) => a.offerId === offerId).length,
  );
  if (applications > 0) return fail(409, 'INVALID_APPLICATION_STATE', 'Oferta ma już aplikacje. Możesz ją zamknąć.');
  offers.splice(index, 1);
  save(state);
  return ok(null, 204);
}

// ---- Zgłoszenia studentów i ocenianie (pracodawca) ----

const seedId = (prefix: string, n: number) => `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const levelId = (criterionId: string, levelNumber: number) => `${criterionId}:L${levelNumber}`;
const round2 = (n: number) => Math.round(n * 100) / 100;

/** Wzór z API_CONTRACT.md (sekcja 9): wynik = suma( waga * poziom / 3 ), zaokrąglony do 2 miejsc. */
function buildEvaluation(
  task: TaskPreviewDto,
  picks: { criterionId: string; levelNumber: 0 | 1 | 2 | 3; comment: string | null }[],
  feedback: string | null,
  ids: { evaluationId: string; submissionId: string; evaluatedAt: string },
): EvaluationDto {
  const criteria = [...task.rubricPreview]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => {
      const pick = picks.find((p) => p.criterionId === c.criterionId)!;
      return {
        criterionId: c.criterionId,
        name: c.name,
        weight: c.weight,
        levelNumber: pick.levelNumber,
        levelDescription: c.levels.find((l) => l.levelNumber === pick.levelNumber)!.description,
        contribution: round2((c.weight * pick.levelNumber) / 3),
        comment: pick.comment,
      };
    });
  const percentageResult = round2(criteria.reduce((sum, c) => sum + (c.weight * c.levelNumber) / 3, 0));
  return {
    ...ids,
    percentageResult,
    isPassed: percentageResult >= task.passThreshold,
    passThreshold: task.passThreshold,
    feedback,
    criteria,
  };
}

/** Przykładowe zgłoszenia do trzech pierwszych ofert pracodawcy (zgodne z liczbą „Do oceny" 3 / 0 / 1). */
function seedEmployerApplications(offers: OfferDto[]): MockEmployerApplication[] {
  const [analyst, dotnet, java] = offers;
  const students = [
    { firstName: 'Anna', lastName: 'Kowalska', email: 'anna.kowalska@student.example.pl' },
    { firstName: 'Jan', lastName: 'Nowak', email: 'jan.nowak@student.example.pl' },
    { firstName: 'Maria', lastName: 'Wiśniewska', email: 'maria.wisniewska@student.example.pl' },
    { firstName: 'Piotr', lastName: 'Zieliński', email: 'piotr.zielinski@student.example.pl' },
    { firstName: 'Katarzyna', lastName: 'Lewandowska', email: 'katarzyna.lewandowska@student.example.pl' },
    { firstName: 'Tomasz', lastName: 'Wójcik', email: 'tomasz.wojcik@student.example.pl' },
    { firstName: 'Ewa', lastName: 'Kamińska', email: 'ewa.kaminska@student.example.pl' },
    { firstName: 'Michał', lastName: 'Dąbrowski', email: 'michal.dabrowski@student.example.pl' },
  ];
  const att = (n: number, fileName: string, contentType: string, size: number) => ({
    attachmentId: seedId('f', n),
    fileName,
    contentType,
    fileSizeBytes: size,
  });
  const make = (
    n: number,
    offer: OfferDto,
    status: ApplicationStatus,
    appliedAt: string,
    startedAt: string | null,
    sub?: { submittedAt: string; late?: boolean; description?: string; link?: string; files?: ReturnType<typeof att>[] },
    result?: { levels: (0 | 1 | 2 | 3)[]; feedback: string | null },
  ): MockEmployerApplication => {
    const task = offer.taskPreview!;
    const applicationId = seedId('a', n);
    const endsAt = startedAt ? new Date(Date.parse(startedAt) + task.timeLimitMinutes * 60_000).toISOString() : null;
    const submission: SubmissionDto | null = sub
      ? {
          submissionId: seedId('b', n),
          applicationId,
          description: sub.description ?? null,
          link: sub.link ?? null,
          submittedAt: sub.submittedAt,
          isLate: !!sub.late,
          status,
          attachments: sub.files ?? [],
        }
      : null;
    const evaluation =
      submission && result
        ? buildEvaluation(
            task,
            [...task.rubricPreview]
              .sort((a, b) => a.sortOrder - b.sortOrder)
              .map((c, i) => ({
                criterionId: c.criterionId,
                levelNumber: result.levels[i],
                comment: i === 0 ? 'Komentarz rekrutera do tego kryterium (mock).' : null,
              })),
            result.feedback,
            { evaluationId: seedId('e', n), submissionId: submission.submissionId, evaluatedAt: '2026-12-10T16:00:00.000Z' },
          )
        : null;
    return {
      applicationId,
      student: students[n - 1],
      offerId: offer.offerId,
      taskId: task.taskId,
      status,
      appliedAt,
      startedAt,
      endsAt,
      submission,
      evaluation,
      invitedToNextStage: false,
    };
  };

  return [
    make(1, analyst, 'SubmittedForReview', '2026-12-10T08:00:00.000Z', '2026-12-10T08:10:00.000Z', {
      submittedAt: '2026-12-10T09:40:00.000Z',
      description: 'Zebrałam dane z trzech arkuszy i przygotowałam podsumowanie sprzedaży w podziale na regiony. Najważniejsze wnioski są w raporcie.',
      link: 'https://example.com/analiza-sprzedazy',
      files: [att(1, 'analiza.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 204800), att(2, 'raport.pdf', 'application/pdf', 1_258_291)],
    }),
    make(2, analyst, 'SubmittedForReview', '2026-12-10T09:00:00.000Z', '2026-12-10T09:05:00.000Z', {
      submittedAt: '2026-12-10T11:30:00.000Z',
      late: true,
      description: 'Przepraszam za spóźnienie, problem z plikiem źródłowym.',
      files: [att(3, 'analiza_sprzedazy.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 153600)],
    }),
    make(3, analyst, 'SubmittedForReview', '2026-12-10T10:00:00.000Z', '2026-12-10T10:02:00.000Z', {
      submittedAt: '2026-12-10T11:15:00.000Z',
      link: 'https://example.com/moj-dashboard',
    }),
    make(4, analyst, 'ProcessFinished', '2026-12-09T08:00:00.000Z', '2026-12-09T08:05:00.000Z', {
      submittedAt: '2026-12-09T09:30:00.000Z',
      description: 'Analiza w załączonym arkuszu.',
      files: [att(4, 'analiza_piotr.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 307200)],
    }, { levels: [3, 3, 2, 2], feedback: 'Bardzo dobra, uporządkowana analiza. Warto dopracować obsługę brakujących danych.' }),
    make(5, analyst, 'InProgress', '2026-12-11T07:30:00.000Z', '2026-12-11T07:35:00.000Z'),
    make(6, dotnet, 'ProcessFinished', '2026-12-08T10:00:00.000Z', '2026-12-08T10:05:00.000Z', {
      submittedAt: '2026-12-08T11:40:00.000Z',
      description: 'Znalazłem część błędów w kontrolerze.',
      files: [att(5, 'uwagi.pdf', 'application/pdf', 98304)],
    }, { levels: [1, 1, 1, 0], feedback: null }),
    make(7, dotnet, 'NotStarted', '2026-12-11T09:00:00.000Z', null),
    make(8, java, 'SubmittedForReview', '2026-12-09T12:00:00.000Z', '2026-12-09T12:05:00.000Z', {
      submittedAt: '2026-12-09T14:50:00.000Z',
      description: 'Refaktoryzacja serwisu zgodnie z zasadami SOLID, szczegóły w repozytorium.',
      link: 'https://github.com/example/refaktoryzacja',
      files: [att(6, 'refaktoryzacja.zip', 'application/zip', 2_621_440)],
    }),
  ];
}

function employerApps(state: MockState): MockEmployerApplication[] {
  state.employerApplications ??= seedEmployerApplications(ownOffers(state));
  return state.employerApplications;
}

const STATUS_RANK = ['NotStarted', 'InProgress', 'SubmittedForReview', 'ProcessFinished'];

/** Sortowanie przed paginacją. Brak oceny i brak czasu nie są zerem — te zgłoszenia idą na koniec. */
function compareApplications(a: MockEmployerApplication, b: MockEmployerApplication, sort: string, descending: boolean): number {
  const id = a.applicationId.localeCompare(b.applicationId);
  const sign = descending ? -1 : 1;
  if (sort === 'result') {
    const left = a.evaluation?.percentageResult ?? null;
    const right = b.evaluation?.percentageResult ?? null;
    if (left === null || right === null) return left === right ? id : left === null ? 1 : -1;
    return left === right ? id : (left - right) * sign;
  }
  if (sort === 'duration') {
    const left = a.startedAt && a.submission?.submittedAt ? Date.parse(a.submission.submittedAt) - Date.parse(a.startedAt) : null;
    const right = b.startedAt && b.submission?.submittedAt ? Date.parse(b.submission.submittedAt) - Date.parse(b.startedAt) : null;
    if (left === null || right === null) return left === right ? id : left === null ? 1 : -1;
    return left === right ? id : (left - right) * sign;
  }
  if (sort === 'status') {
    const byStatus = (STATUS_RANK.indexOf(a.status) - STATUS_RANK.indexOf(b.status)) * sign;
    if (byStatus !== 0) return byStatus;
    const byApplied = b.appliedAt.localeCompare(a.appliedAt);
    return byApplied !== 0 ? byApplied : id;
  }
  if (sort === 'name') {
    const byLast = a.student.lastName.localeCompare(b.student.lastName, 'pl');
    if (byLast !== 0) return byLast * sign;
    const byFirst = a.student.firstName.localeCompare(b.student.firstName, 'pl');
    return byFirst !== 0 ? byFirst * sign : id;
  }
  const byApplied = a.appliedAt.localeCompare(b.appliedAt);
  return byApplied !== 0 ? byApplied * sign : id;
}

/** GET /employers/me/applications: filtry, sortowanie i paginacja po stronie serwera. */
export function getEmployerApplications(
  offerId: string | null,
  status: string | null,
  page = 1,
  pageSize = 20,
  sort: string | null = null,
  direction: string | null = null,
): MockResult {
  const state = load();
  if (!state.employer) return fail(404, 'NOT_FOUND', 'Brak profilu pracodawcy.');
  const key = sort || 'appliedAt';
  if (!['result', 'appliedAt', 'duration', 'status', 'name'].includes(key)) {
    return fail(400, 'VALIDATION_ERROR', 'Niepoprawne sortowanie.', { sort: ['Dozwolone wartości: result, appliedAt, duration, status, name.'] });
  }
  if (direction != null && direction !== 'asc' && direction !== 'desc') {
    return fail(400, 'VALIDATION_ERROR', 'Niepoprawny kierunek.', { direction: ['Dozwolone wartości: asc, desc.'] });
  }
  const descending = direction === 'desc' || (direction == null && (key === 'result' || key === 'appliedAt'));
  const offers = ownOffers(state);
  const filtered = employerApps(state)
    .filter((a) => (!offerId || a.offerId === offerId) && (!status || a.status === status))
    .sort((a, b) => compareApplications(a, b, key, descending));
  const items: EmployerApplicationDto[] = filtered.slice((page - 1) * pageSize, page * pageSize).map((a) => ({
    applicationId: a.applicationId,
    student: a.student,
    offerId: a.offerId,
    offerTitle: offers.find((o) => o.offerId === a.offerId)?.title ?? '',
    taskTitle: offers.find((o) => o.offerId === a.offerId)?.taskPreview?.title ?? '',
    status: a.status,
    appliedAt: a.appliedAt,
    startedAt: a.startedAt,
    submittedAt: a.submission?.submittedAt ?? null,
    isLate: a.submission ? a.submission.isLate : null,
    submissionId: a.submission?.submissionId ?? null,
    percentageResult: a.evaluation?.percentageResult ?? null,
    invitedToNextStage: a.invitedToNextStage,
  }));
  return ok({ items, page, pageSize, totalCount: filtered.length });
}

/** GET /applications/{id} dla pracodawcy-właściciela (pełna treść zadania zawsze dostępna). */
function getEmployerApplicationDetail(state: MockState, applicationId: string): MockResult {
  const app = employerApps(state).find((a) => a.applicationId === applicationId);
  const offer = app ? ownOffers(state).find((o) => o.offerId === app.offerId) : undefined;
  if (!app || !offer?.taskPreview) return fail(404, 'NOT_FOUND', 'Aplikacja nie istnieje.');
  const task = offer.taskPreview;
  const detail: ApplicationDetailDto = {
    applicationId: app.applicationId,
    taskId: task.taskId,
    taskTitle: task.title,
    offerId: offer.offerId,
    offerTitle: offer.title,
    companyName: state.employer!.companyName,
    status: app.status,
    appliedAt: app.appliedAt,
    startedAt: app.startedAt,
    endsAt: app.endsAt,
    submittedAt: app.submission?.submittedAt ?? null,
    isLate: app.submission ? app.submission.isLate : null,
    submissionId: app.submission?.submissionId ?? null,
    invitedToNextStage: app.invitedToNextStage,
    evaluation: app.evaluation
      ? { percentageResult: app.evaluation.percentageResult, isPassed: app.evaluation.isPassed }
      : null,
    task: {
      preliminaryDescription: task.preliminaryDescription,
      timeLimitMinutes: task.timeLimitMinutes,
      deadline: task.deadline,
      responseFormat: task.responseFormat,
      maxFileSizeBytes: task.maxFileSizeBytes,
      maxFiles: task.maxFiles,
      passThreshold: task.passThreshold,
    },
    detailedDescription: toOwnerTask(state, task).detailedDescription,
  };
  return ok(detail);
}

/** GET /tasks/{id}/rubric dla właściciela: poziomy z `criterionLevelId`. */
export function getRubric(taskId: string): MockResult {
  const state = load();
  const found = state.employer ? findTask(state, taskId) : undefined;
  if (!found) return fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
  const criteria = [...found.task.rubricPreview]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((c) => ({
      ...c,
      levels: c.levels.map((l) => ({ ...l, criterionLevelId: levelId(c.criterionId, l.levelNumber) })),
    }));
  return ok({ taskId, criteria });
}

/** GET /submissions/{id}/attachments/{attachmentId}: w mocku zwraca tylko metadane (treść buduje interceptor). */
export function getAttachment(submissionId: string, attachmentId: string): MockResult {
  const state = load();
  const app = state.employer ? employerApps(state).find((a) => a.submission?.submissionId === submissionId) : undefined;
  const file = app?.submission?.attachments.find((f) => f.attachmentId === attachmentId);
  return file ? ok(file) : fail(404, 'NOT_FOUND', 'Plik nie istnieje.');
}

/** POST /submissions/{id}/evaluation: jedna ocena na zgłoszenie, wynik liczony wg wzoru z kontraktu. */
export function evaluateSubmission(submissionId: string, body: Partial<EvaluationRequest> | null): MockResult {
  const state = load();
  if (!state.employer) return fail(403, 'FORBIDDEN', 'Brak profilu pracodawcy.');
  const app = employerApps(state).find((a) => a.submission?.submissionId === submissionId);
  const offer = app ? ownOffers(state).find((o) => o.offerId === app.offerId) : undefined;
  if (!app || !offer?.taskPreview) return fail(404, 'NOT_FOUND', 'Zgłoszenie nie istnieje.');
  if (app.evaluation) return fail(409, 'EVALUATION_ALREADY_EXISTS', 'To rozwiązanie zostało już ocenione.');
  if (app.status !== 'SubmittedForReview') return fail(409, 'INVALID_APPLICATION_STATE', 'Zgłoszenie nie czeka na ocenę.');

  const task = offer.taskPreview;
  const entries = body?.criterionEvaluations;
  const fail400 = (message: string) => fail(400, 'VALIDATION_ERROR', message, { criterionEvaluations: [message] });
  if (!Array.isArray(entries) || entries.length !== task.rubricPreview.length) {
    return fail400('Wybierz poziom dla każdego kryterium.');
  }
  const picks: { criterionId: string; levelNumber: 0 | 1 | 2 | 3; comment: string | null }[] = [];
  for (const criterion of task.rubricPreview) {
    const entry = entries.find((e) => e.criterionId === criterion.criterionId);
    const level = criterion.levels.find((l) => entry?.criterionLevelId === levelId(criterion.criterionId, l.levelNumber));
    if (!entry || !level) return fail400('Wybierz dokładnie jeden poprawny poziom dla każdego kryterium.');
    if ((entry.comment ?? '').length > 200) return fail400('Komentarz do kryterium może mieć maksymalnie 200 znaków.');
    picks.push({ criterionId: criterion.criterionId, levelNumber: level.levelNumber, comment: entry.comment?.trim() || null });
  }
  if ((body?.feedback ?? '').length > 2000) return fail400('Feedback może mieć maksymalnie 2000 znaków.');

  app.evaluation = buildEvaluation(task, picks, body?.feedback?.trim() || null, {
    evaluationId: uid(),
    submissionId,
    evaluatedAt: new Date().toISOString(),
  });
  app.status = 'ProcessFinished';
  save(state);
  return ok(app.evaluation, 201);
}

/** POST /applications/{id}/next-stage: decyzja pracodawcy (niezależna od wyniku), można ją zmieniać. */
export function setNextStage(applicationId: string, body: { invited?: unknown } | null): MockResult {
  const state = load();
  if (!state.employer) return fail(403, 'FORBIDDEN', 'Brak profilu pracodawcy.');
  const app = employerApps(state).find((a) => a.applicationId === applicationId);
  if (!app) return fail(404, 'NOT_FOUND', 'Aplikacja nie istnieje.');
  if (typeof body?.invited !== 'boolean') {
    return fail(400, 'VALIDATION_ERROR', 'Pole invited jest wymagane.', { invited: ['Pole invited jest wymagane.'] });
  }
  if (app.status !== 'ProcessFinished') {
    return fail(409, 'INVALID_APPLICATION_STATE', 'Zaprosić można dopiero po ocenieniu rozwiązania.');
  }
  app.invitedToNextStage = body.invited;
  save(state);
  return ok({ applicationId, invitedToNextStage: app.invitedToNextStage, updatedAt: new Date().toISOString() });
}

/** POST /tasks/{taskId}/applications */
export function applyToTask(taskId: string): MockResult {
  const state = load();
  const offer = offerByTaskId(taskId);
  if (!offer || offer.status !== 'Open') return fail(404, 'NOT_FOUND', 'Zadanie nie istnieje.');
  if (!state.student?.termsAcceptedAt) return fail(403, 'FORBIDDEN', 'Uzupełnij profil kandydata.');
  if (state.applications.some((a) => a.taskId === taskId)) {
    return fail(409, 'ALREADY_APPLIED', 'Kandydat już aplikował na to zadanie.');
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
  const state = load();
  if (state.employer) {
    const app = employerApps(state).find((a) => a.applicationId === applicationId);
    return app?.submission ? ok(app.submission) : fail(404, 'NOT_FOUND', 'Zgłoszenie nie istnieje.');
  }
  const submission = state.submissions[applicationId];
  return submission ? ok(submission) : fail(404, 'NOT_FOUND', 'Zgłoszenie nie istnieje.');
}

/** GET /submissions/{id}/evaluation */
export function getEvaluation(submissionId: string): MockResult {
  const state = load();
  if (state.employer) {
    const app = employerApps(state).find((a) => a.submission?.submissionId === submissionId);
    return app?.evaluation ? ok(app.evaluation) : fail(404, 'NOT_FOUND', 'Ocena nie została jeszcze wystawiona.');
  }
  settleEvaluations(state);
  const evaluation = state.evaluations[submissionId];
  return evaluation ? ok(evaluation) : fail(404, 'NOT_FOUND', 'Ocena nie jest jeszcze dostępna.');
}

/** GET /applications/{id}: treść zadania tylko po starcie (przed startem null). */
export function getApplication(applicationId: string): MockResult {
  const state = load();
  if (state.employer) return getEmployerApplicationDetail(state, applicationId);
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


