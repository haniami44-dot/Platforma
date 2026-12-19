// DTO zgodne z docs/API_CONTRACT.md (wersja 1.1).
// Zmiany kontraktu wprowadzamy najpierw w dokumentacji, potem tutaj.

// ---- Enumy ----
export type OfferStatus = 'Draft' | 'Open' | 'Closed';
export type ApplicationStatus = 'NotStarted' | 'InProgress' | 'SubmittedForReview' | 'ProcessFinished';
export type WorkMode = 'Remote' | 'Hybrid' | 'OnSite';
export type WorkDimension = 'FullTime' | 'PartTime' | 'Internship';
export type ProfileType = 'Student' | 'Employer';
export type FileFormat =
  | 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'png' | 'jpg' | 'zip' | 'txt'
  | 'py' | 'cs' | 'java' | 'js' | 'ts' | 'sql' | 'ipynb' | 'csv' | 'md' | 'json';

export type ApplicationSort = 'result' | 'appliedAt' | 'duration' | 'status' | 'name';

// ---- Wspólne ----
export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface ApiError {
  code: string;
  message: string;
  details: unknown;
}

// ---- Użytkownik i profile ----
export interface UserDto {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  profileType: ProfileType | null;
  profileCompleted: boolean;
  /** Konto otwarte przyciskiem „Wypróbuj demo”. Każde kliknięcie ma własną kopię danych. */
  isDemo?: boolean;
}

export interface StudentProfileDto {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  university: string | null;
  fieldOfStudy: string | null;
  termsAcceptedAt: string | null;
}

export interface StudentProfileRequest {
  firstName: string;
  lastName: string;
  university?: string | null;
  fieldOfStudy?: string | null;
  termsAccepted: boolean;
}

// ---- Pracodawca ----
export interface EmployerProfileDto {
  userId: string;
  email: string;
  companyName: string;
  companyDescription: string | null;
  industry: string | null;
  recruiterFirstName: string;
  recruiterLastName: string;
  /** Tylko do odczytu; w MVP backend ustawia je ręcznie. Publikowanie ofert wymaga `true`. */
  isApproved: boolean;
  /** Czy zapisane jest logo firmy. Sam plik jest pod GET /api/employers/me/logo. */
  hasLogo: boolean;
}

export interface EmployerProfileRequest {
  companyName: string;
  companyDescription?: string | null;
  industry?: string | null;
  recruiterFirstName: string;
  recruiterLastName: string;
}

/** Element GET /api/employers/me/offers (oferty pracodawcy we wszystkich statusach). */
export interface EmployerOfferDto {
  offerId: string;
  title: string;
  status: OfferStatus;
  applicationLimit: number | null;
  applicationsCount: number;
  /** Liczba aplikacji w statusie SubmittedForReview. */
  toReviewCount: number;
  createdAt: string;
  updatedAt: string;
  task: { taskId: string; title: string; deadline: string | null } | null;
}

// ---- Tworzenie oferty, zadania i rubryki (pracodawca) ----
/** POST / PUT /api/offers. */
export interface OfferRequest {
  title: string;
  description: string;
  position: string;
  city: string;
  workMode: WorkMode;
  workDimension: WorkDimension;
  applicationLimit: number | null;
  categoryId: string | null;
  skillIds?: string[];
}

/** POST /api/offers/{offerId}/task, PUT /api/tasks/{taskId}. */
export interface TaskRequest {
  title: string;
  preliminaryDescription: string;
  detailedDescription: string;
  passThreshold: number;
  timeLimitMinutes: number;
  deadline: string | null;
  responseFormat: FileFormat[];
  maxFileSizeBytes: number;
  skillIds?: string[];
  /** Klucz oceny. Puste lub brak oznacza, że pracodawca go nie podał. Kandydat go nie dostaje. */
  graderNote?: string | null;
}

/** Zadanie widziane przez właściciela: podgląd + szczegółowa treść. */
export interface TaskOwnerDto extends TaskPreviewDto {
  detailedDescription: string;
  graderNote?: string | null;
}

export interface TaskMaterialDto {
  materialId: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
}

export interface TaskTemplateCriterionDto {
  name: string;
  description: string;
  weight: number;
  sortOrder: number;
  skillId: string | null;
  skillName: string | null;
  useChosenLanguage: boolean;
  levels: { levelNumber: number; description: string }[];
}

export interface TaskTemplateDto {
  templateId: string;
  categoryName: string;
  title: string;
  context: string;
  instructions: string;
  graderNote: string | null;
  timeLimitMinutes: number;
  passThreshold: number;
  responseFormat: FileFormat[];
  choosesLanguage: boolean;
  skills: { skillId: string; name: string }[];
  criteria: TaskTemplateCriterionDto[];
  files: { fileName: string; contentType: string; fileSizeBytes: number }[];
}

export interface TaskTemplateCatalogDto {
  templates: TaskTemplateDto[];
  languages: { skillId: string; name: string }[];
}

export interface RubricCriterionRequest {
  name: string;
  description: string;
  weight: number;
  sortOrder: number;
  /** Null: kryterium liczy się tylko do wyniku ogólnego. */
  skillId: string | null;
  levels: RubricLevelPreviewDto[];
}

export interface RubricRequest {
  criteria: RubricCriterionRequest[];
}

// ---- Zgłoszenia studentów i ocenianie (pracodawca) ----
/** Element GET /api/employers/me/applications. */
export interface EmployerApplicationDto {
  applicationId: string;
  student: { firstName: string; lastName: string; email: string };
  offerId: string;
  offerTitle: string;
  taskTitle: string;
  status: ApplicationStatus;
  appliedAt: string;
  startedAt: string | null;
  submittedAt: string | null;
  isLate: boolean | null;
  submissionId: string | null;
  percentageResult: number | null;
  invitedToNextStage: boolean;
}

export interface EmployerApplicationsQuery {
  offerId?: string;
  status?: ApplicationStatus;
  sort?: ApplicationSort;
  direction?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

/** GET /api/tasks/{taskId}/rubric dla pracodawcy: poziomy z `criterionLevelId` (potrzebne do oceny). */
export interface RubricLevelDto extends RubricLevelPreviewDto {
  criterionLevelId: string;
}

export interface RubricCriterionDto {
  criterionId: string;
  name: string;
  description: string;
  weight: number;
  sortOrder: number;
  skillId: string | null;
  levels: RubricLevelDto[];
}

export interface RubricDto {
  taskId: string;
  criteria: RubricCriterionDto[];
}

/** POST /api/submissions/{submissionId}/evaluation. Wyniku nie wysyłamy - liczy go backend. */
export interface EvaluationRequest {
  criterionEvaluations: { criterionId: string; criterionLevelId: string; comment: string | null }[];
  feedback: string | null;
}

/** POST /api/applications/{id}/next-stage (request: { invited }). */
export interface NextStageResponse {
  applicationId: string;
  invitedToNextStage: boolean;
  updatedAt: string;
}

// ---- Słowniki ----
export interface CategoryDto {
  categoryId: string;
  name: string;
  description: string | null;
}

export interface SkillDto {
  skillId: string;
  name: string;
  categoryId: string;
}

// ---- Umiejętności studenta (GET/PUT /api/students/me/skills) ----
export type SkillLevel = 0 | 1 | 2 | 3;

/** Jedno ocenione zadanie uwzględnione w średniej skilla. */
export interface SkillTaskScoreDto {
  taskId: string;
  title: string;
  score: number;
}

/**
 * `declaredLevel` ustawia kandydat. Średnią i listę zadań wylicza backend
 * z kryteriów przypisanych do skilla. Skill bez takich ocen nie ma `averageScore`.
 */
export interface StudentSkillDto {
  skillId: string;
  name: string;
  category: string;
  declaredLevel: SkillLevel | null;
  averageScore: number | null;
  evaluatedTasksCount: number;
  tasks: SkillTaskScoreDto[];
}

export interface StudentSkillsRequest {
  items: { skillId: string; declaredLevel: SkillLevel }[];
}

// ---- Oferty i zadanie (podgląd) ----
export interface RubricLevelPreviewDto {
  levelNumber: 0 | 1 | 2 | 3;
  description: string;
}

export interface RubricCriterionPreviewDto {
  criterionId: string;
  name: string;
  description: string;
  weight: number;
  sortOrder: number;
  skillId: string | null;
  levels: RubricLevelPreviewDto[];
}

export interface TaskPreviewDto {
  taskId: string;
  title: string;
  preliminaryDescription: string;
  timeLimitMinutes: number;
  deadline: string | null;
  responseFormat: FileFormat[];
  maxFileSizeBytes: number;
  maxFiles: number;
  passThreshold: number;
  skills: { skillId: string; name: string }[];
  rubricPreview: RubricCriterionPreviewDto[];
}

export interface OfferDto {
  offerId: string;
  title: string;
  description: string;
  position: string;
  city: string;
  workMode: WorkMode;
  workDimension: WorkDimension;
  status: OfferStatus;
  applicationLimit: number | null;
  applicationsCount: number;
  applicationLimitReached: boolean;
  createdAt: string;
  employer: { companyName: string; hasLogo?: boolean };
  category: { categoryId: string; name: string } | null;
  draftSkillIds?: string[];
  taskPreview: TaskPreviewDto | null;
}

export interface OffersQuery {
  search?: string;
  city?: string;
  workMode?: WorkMode;
  workDimension?: WorkDimension;
  categoryId?: string;
  skillIds?: string[];
  page?: number;
  pageSize?: number;
}

// ---- Aplikacje ----
export interface ApplicationSummaryDto {
  applicationId: string;
  taskId: string;
  taskTitle: string;
  offerId: string;
  offerTitle: string;
  companyName: string;
  status: ApplicationStatus;
  appliedAt: string;
  startedAt: string | null;
  endsAt: string | null;
  submittedAt: string | null;
  isLate: boolean | null;
  submissionId: string | null;
  invitedToNextStage: boolean;
  evaluation: { percentageResult: number; isPassed: boolean } | null;
}

export interface ApplicationDetailDto extends ApplicationSummaryDto {
  task: {
    preliminaryDescription: string;
    timeLimitMinutes: number;
    deadline: string | null;
    responseFormat: FileFormat[];
    maxFileSizeBytes: number;
    maxFiles: number;
    passThreshold: number;
  };
  /** null dopóki status = NotStarted. */
  detailedDescription: string | null;
  /** Puste przed rozpoczęciem. Po starcie: materiały przygotowane przez pracodawcę. */
  materials?: TaskMaterialDto[];
}

export interface StartApplicationResponse {
  applicationId: string;
  status: ApplicationStatus;
  startedAt: string;
  endsAt: string;
  detailedDescription: string;
}

// ---- Zgłoszenie ----
export interface AttachmentDto {
  attachmentId: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
}

export interface SubmissionDto {
  submissionId: string;
  applicationId: string;
  description: string | null;
  link: string | null;
  submittedAt: string;
  isLate: boolean;
  status: ApplicationStatus;
  attachments: AttachmentDto[];
}

// ---- Ocena ----
export interface CriterionResultDto {
  criterionId: string;
  name: string;
  weight: number;
  levelNumber: 0 | 1 | 2 | 3;
  levelDescription: string;
  contribution: number;
  comment: string | null;
}

export interface EvaluationDto {
  evaluationId: string;
  submissionId: string;
  percentageResult: number;
  isPassed: boolean;
  passThreshold: number;
  feedback: string | null;
  evaluatedAt: string;
  criteria: CriterionResultDto[];
}
