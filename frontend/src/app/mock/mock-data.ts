import { HttpParams } from '@angular/common/http';
import {
  CategoryDto,
  EmployerOfferDto,
  FileFormat,
  OfferDto,
  PagedResult,
  RubricCriterionPreviewDto,
  SkillDto,
  WorkDimension,
  WorkMode,
} from '../core/models/api.models';

// Dane przykładowe do pracy bez backendu. Nie zawierają danych osobowych.
// Format identyfikatorów: UUID (prefiks wskazuje typ zasobu).
const uuid = (prefix: string, n: number) =>
  `${prefix}0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

// ---- Kategorie i umiejętności ----
export const MOCK_CATEGORIES: CategoryDto[] = [
  { categoryId: uuid('c', 1), name: 'IT', description: 'Technologie informacyjne' },
  { categoryId: uuid('c', 2), name: 'Marketing', description: 'Marketing i komunikacja' },
  { categoryId: uuid('c', 3), name: 'Sprzedaż', description: 'Sprzedaż i obsługa klienta' },
  { categoryId: uuid('c', 5), name: 'Analiza danych', description: 'Analiza danych, statystyka i uczenie maszynowe' },
  { categoryId: uuid('c', 6), name: 'UX / UI', description: 'Projektowanie interfejsów i doświadczeń użytkownika' },
  { categoryId: uuid('c', 7), name: 'Finanse, księgowość, bankowość', description: 'Finanse, księgowość i bankowość' },
  { categoryId: uuid('c', 8), name: 'Języki obce', description: 'Języki obce' },
  { categoryId: uuid('c', 9), name: 'Zarządzanie projektami', description: 'Zarządzanie projektami i praca zespołowa' },
  { categoryId: uuid('c', 10), name: 'Skille ogólne', description: 'Umiejętności przydatne niezależnie od dziedziny' },
];

const IT = uuid('c', 1);
const MARKETING = uuid('c', 2);
const SALES = uuid('c', 3);
const DATA = uuid('c', 5);
const UX = uuid('c', 6);
const FINANCE = uuid('c', 7);
const LANGUAGES = uuid('c', 8);
const PROJECTS = uuid('c', 9);
const GENERAL = uuid('c', 10);

const skillRow = (n: number, name: string, categoryId: string): SkillDto => ({ skillId: uuid('5', n), name, categoryId });

export const MOCK_SKILLS: SkillDto[] = [
  skillRow(1, 'Python', IT),
  skillRow(2, 'C#', IT),
  skillRow(3, '.NET', IT),
  skillRow(4, 'Java', IT),
  skillRow(5, 'Docker', IT),
  skillRow(6, 'SQL', IT),
  skillRow(7, 'Excel', DATA),
  skillRow(8, 'Power BI', IT),
  skillRow(9, 'SEO', MARKETING),
  skillRow(10, 'Analiza', MARKETING),
  skillRow(11, 'CRM', SALES),
  skillRow(12, 'C / C++', IT),
  skillRow(13, 'JavaScript / TypeScript', IT),
  skillRow(14, 'Spring Boot', IT),
  skillRow(15, 'Angular', IT),
  skillRow(16, 'React', IT),
  skillRow(17, 'PostgreSQL', IT),
  skillRow(18, 'Testowanie oprogramowania', IT),
  skillRow(19, 'Git', IT),
  skillRow(20, 'GitHub / GitLab', IT),
  skillRow(21, 'CI/CD', IT),
  skillRow(22, 'AWS / Azure', IT),
  skillRow(23, 'Kubernetes', IT),
  skillRow(24, 'Security', IT),
  skillRow(25, 'Tableau', DATA),
  skillRow(26, 'NumPy', DATA),
  skillRow(27, 'Pandas', DATA),
  skillRow(28, 'Matplotlib', DATA),
  skillRow(29, 'Seaborn', DATA),
  skillRow(30, 'Scipy', DATA),
  skillRow(31, 'Statsmodels', DATA),
  skillRow(32, 'Scikit-learn', DATA),
  skillRow(33, 'TensorFlow / PyTorch', DATA),
  skillRow(34, 'ML / DL', DATA),
  skillRow(35, 'AI', DATA),
  skillRow(36, 'Figma', UX),
  skillRow(37, 'Canva', UX),
  skillRow(38, 'Adobe Photoshop', UX),
  skillRow(39, 'Adobe Illustrator', UX),
  skillRow(40, 'Adobe InDesign', UX),
  skillRow(41, 'Projektowanie', UX),
  skillRow(42, 'Wireframing', UX),
  skillRow(43, 'Prototypowanie', UX),
  skillRow(44, 'User flow', UX),
  skillRow(45, 'Testy użyteczności', UX),
  skillRow(46, 'SEM', MARKETING),
  skillRow(47, 'Copywriting', MARKETING),
  skillRow(48, 'Social media', MARKETING),
  skillRow(49, 'Kampanie marketingowe', MARKETING),
  skillRow(50, 'Reklama', MARKETING),
  skillRow(51, 'Negocjacje', SALES),
  skillRow(52, 'Prezentacja produktu', SALES),
  skillRow(53, 'Obsługa klienta', SALES),
  skillRow(54, 'Obsługa reklamacji', SALES),
  skillRow(55, 'Komunikacja', SALES),
  skillRow(56, 'Salesforce', SALES),
  skillRow(57, 'HubSpot', SALES),
  skillRow(58, 'Budżetowanie', FINANCE),
  skillRow(59, 'Fakturacja', FINANCE),
  skillRow(60, 'Rozliczanie kosztów', FINANCE),
  skillRow(61, 'Rachunkowość', FINANCE),
  skillRow(62, 'Podatki', FINANCE),
  skillRow(63, 'Analiza finansowa', FINANCE),
  skillRow(64, 'Angielski', LANGUAGES),
  skillRow(65, 'Niemiecki', LANGUAGES),
  skillRow(66, 'Hiszpański', LANGUAGES),
  skillRow(67, 'Francuski', LANGUAGES),
  skillRow(68, 'Włoski', LANGUAGES),
  skillRow(69, 'Ukraiński', LANGUAGES),
  skillRow(70, 'Rosyjski', LANGUAGES),
  skillRow(71, 'Scrum / Agile', PROJECTS),
  skillRow(72, 'Jira', PROJECTS),
  skillRow(73, 'Confluence', PROJECTS),
  skillRow(74, 'Miro', PROJECTS),
  skillRow(75, 'Trello', PROJECTS),
  skillRow(76, 'Analityczne myślenie', GENERAL),
  skillRow(77, 'Kreatywność', GENERAL),
  skillRow(78, 'Komunikacja pisemna', GENERAL),
  skillRow(79, 'Skrupulatność', GENERAL),
  skillRow(80, 'Prezentowanie wyników', GENERAL),
  skillRow(81, 'Argumentacja', GENERAL),
  skillRow(82, 'Python', DATA),
  skillRow(83, 'SQL', DATA),
  skillRow(84, 'Excel', FINANCE),
];

const skill = (name: string) => {
  const s = MOCK_SKILLS.find((x) => x.name === name)!;
  return { skillId: s.skillId, name: s.name };
};

// ---- Oferty ----
/** Rubryka w stylu RubrykaPrzyklad.png: kryteria z wagami (suma 100), poziomy 0-3. */
function rubric(offerNo: number): RubricCriterionPreviewDto[] {
  const criteria: [string, string, number][] = [
    ['Poprawność działania', 'Czy rozwiązanie spełnia wymagania.', 40],
    ['Wydajność', 'Jakość i efektywność rozwiązania.', 20],
    ['Czytelność', 'Przejrzystość i uporządkowanie pracy.', 20],
    ['Obsługa błędów', 'Przewidywanie i obsługa przypadków brzegowych.', 20],
  ];
  return criteria.map(([name, description, weight], i) => ({
    criterionId: uuid('d', offerNo * 10 + i + 1),
    name,
    description,
    weight,
    sortOrder: i + 1,
    skillId: null,
    levels: [
      { levelNumber: 0, description: 'Brak realizacji' },
      { levelNumber: 1, description: 'Spełnia część wymagań' },
      { levelNumber: 2, description: 'Spełnia większość wymagań, drobne błędy' },
      { levelNumber: 3, description: 'Spełnia wszystkie wymagania, w tym przypadki brzegowe' },
    ],
  }));
}

interface OfferSpec {
  title: string;
  position: string;
  company: string;
  city: string;
  workMode: WorkMode;
  workDimension: WorkDimension;
  categoryId: string;
  skills: string[];
  taskTitle: string;
  taskDescription: string;
  minutes: number;
  formats: FileFormat[];
  limit: number | null;
  count: number;
}

const SPECS: OfferSpec[] = [
  { title: 'Junior .NET Developer', position: 'Młodszy specjalista', company: 'Softline', city: 'Warszawa', workMode: 'Hybrid', workDimension: 'PartTime', categoryId: IT, skills: ['C#', '.NET', 'SQL'], taskTitle: 'Sprawdź kod API', taskDescription: 'Przejrzyj fragment API w C# i wskaż błędy oraz poprawki.', minutes: 120, formats: ['pdf', 'zip'], limit: 30, count: 12 },
  { title: 'Młodszy Analityk Danych', position: 'Analityk danych', company: 'DataPoint', city: 'Warszawa', workMode: 'Hybrid', workDimension: 'Internship', categoryId: IT, skills: ['Excel', 'Power BI', 'SQL'], taskTitle: 'Analiza danych sprzedażowych', taskDescription: 'Przygotuj analizę przykładowego zbioru danych sprzedażowych.', minutes: 120, formats: ['pdf', 'xlsx'], limit: 30, count: 12 },
  { title: 'Python Developer (staż)', position: 'Stażysta', company: 'Pythonia', city: 'Kraków', workMode: 'Remote', workDimension: 'Internship', categoryId: IT, skills: ['Python', 'Docker'], taskTitle: 'Skrypt do przetwarzania CSV', taskDescription: 'Napisz skrypt, który czyści i agreguje plik CSV.', minutes: 90, formats: ['zip', 'txt'], limit: 20, count: 20 },
  { title: 'Junior Java Developer', position: 'Młodszy programista', company: 'JavaWorks', city: 'Wrocław', workMode: 'OnSite', workDimension: 'FullTime', categoryId: IT, skills: ['Java', 'SQL'], taskTitle: 'Refaktoryzacja serwisu', taskDescription: 'Zrefaktoryzuj przykładowy serwis zgodnie z dobrymi praktykami.', minutes: 180, formats: ['zip', 'pdf'], limit: null, count: 4 },
  { title: 'Junior SEO Copywriter', position: 'Copywriter', company: 'PikSEO', city: 'Warszawa', workMode: 'Remote', workDimension: 'PartTime', categoryId: MARKETING, skills: ['SEO', 'Analiza'], taskTitle: 'Przygotowanie mini strategii SEO', taskDescription: 'Przeanalizuj stronę internetową i zaproponuj trzy działania, które poprawią jej widoczność.', minutes: 120, formats: ['pdf', 'docx'], limit: 25, count: 7 },
  { title: 'Specjalista ds. social media', position: 'Młodszy specjalista', company: 'BrandLab', city: 'Gdańsk', workMode: 'Hybrid', workDimension: 'FullTime', categoryId: MARKETING, skills: ['Analiza'], taskTitle: 'Plan postów na miesiąc', taskDescription: 'Zaplanuj kalendarz publikacji dla wskazanej marki.', minutes: 150, formats: ['pdf', 'pptx'], limit: 40, count: 15 },
  { title: 'Asystent sprzedaży', position: 'Asystent', company: 'SalesPro', city: 'Poznań', workMode: 'OnSite', workDimension: 'PartTime', categoryId: SALES, skills: ['CRM', 'Excel'], taskTitle: 'Ofertowanie dla klienta B2B', taskDescription: 'Przygotuj ofertę handlową na podstawie krótkiego briefu.', minutes: 60, formats: ['pdf', 'docx'], limit: 15, count: 3 },
  { title: 'Junior Data Engineer', position: 'Młodszy inżynier danych', company: 'DataPoint', city: 'Warszawa', workMode: 'Remote', workDimension: 'FullTime', categoryId: IT, skills: ['Python', 'SQL', 'Docker'], taskTitle: 'Zaprojektuj prosty pipeline', taskDescription: 'Opisz i zaimplementuj prosty pipeline ETL.', minutes: 180, formats: ['zip', 'pdf'], limit: 10, count: 4 },
  { title: 'Praktykant QA', position: 'Tester', company: 'Softline', city: 'Warszawa', workMode: 'Hybrid', workDimension: 'Internship', categoryId: IT, skills: ['SQL', 'Excel'], taskTitle: 'Scenariusze testowe', taskDescription: 'Przygotuj scenariusze testowe dla formularza rejestracji.', minutes: 90, formats: ['pdf', 'xlsx', 'png'], limit: 50, count: 9 },
];

export const MOCK_OFFERS: OfferDto[] = SPECS.map((s, i) => {
  const n = i + 1;
  const category = MOCK_CATEGORIES.find((c) => c.categoryId === s.categoryId)!;
  const offer: OfferDto = {
    offerId: uuid('5', 100 + n),
    title: s.title,
    description: `Oferta dla osób zaczynających karierę: ${s.position.toLowerCase()} w firmie ${s.company}.`,
    position: s.position,
    city: s.city,
    workMode: s.workMode,
    workDimension: s.workDimension,
    status: 'Open',
    applicationLimit: s.limit,
    applicationsCount: s.count,
    applicationLimitReached: s.limit !== null && s.count >= s.limit,
    // Najnowsze oferty mają mniejszy numer (domyślne sortowanie: najnowsze na początku).
    createdAt: new Date(Date.UTC(2026, 11, 10 - i, 9, 0, 0)).toISOString(),
    employer: { companyName: s.company },
    category: { categoryId: category.categoryId, name: category.name },
    taskPreview: {
      taskId: uuid('7', n),
      title: s.taskTitle,
      preliminaryDescription: s.taskDescription,
      timeLimitMinutes: s.minutes,
      deadline: '2026-12-20T22:59:00Z', // 23:59 czasu polskiego
      responseFormat: s.formats,
      maxFileSizeBytes: 10 * 1024 * 1024,
      maxFiles: 3,
      passThreshold: 60,
      skills: s.skills.map(skill),
      rubricPreview: rubric(n),
    },
  };
  return offer;
});

// ---- Oferty zalogowanego pracodawcy (panel pracodawcy) ----
/**
 * Oferty "należące" do mockowego pracodawcy we wszystkich statusach: trzy opublikowane,
 * szkic bez zadania i zamknięta. Nazwę firmy podmienia mock-db na nazwę z profilu pracodawcy.
 */
export const MOCK_EMPLOYER_OFFERS: OfferDto[] = [
  MOCK_OFFERS[1],
  MOCK_OFFERS[0],
  MOCK_OFFERS[3],
  {
    ...MOCK_OFFERS[4],
    offerId: uuid('5', 201),
    title: 'Content marketing (szkic)',
    status: 'Draft',
    applicationsCount: 0,
    applicationLimitReached: false,
    createdAt: '2026-12-11T08:00:00.000Z',
    taskPreview: null,
  },
  {
    ...MOCK_OFFERS[6],
    offerId: uuid('5', 202),
    title: 'Asystent sprzedaży (edycja jesienna)',
    status: 'Closed',
    createdAt: '2026-10-05T09:00:00.000Z',
    taskPreview: { ...MOCK_OFFERS[6].taskPreview!, taskId: uuid('7', 202) },
  },
];

/** Liczba rozwiązań czekających na ocenę - dane przykładowe, w kolejności MOCK_EMPLOYER_OFFERS. */
const MOCK_TO_REVIEW = [3, 0, 1, 0, 0];

/** OfferDto -> element listy GET /employers/me/offers. */
export function toEmployerOffer(offer: OfferDto): EmployerOfferDto {
  const index = MOCK_EMPLOYER_OFFERS.findIndex((o) => o.offerId === offer.offerId);
  return {
    offerId: offer.offerId,
    title: offer.title,
    status: offer.status,
    applicationLimit: offer.applicationLimit,
    applicationsCount: offer.applicationsCount,
    toReviewCount: MOCK_TO_REVIEW[index] ?? 0,
    createdAt: offer.createdAt,
    updatedAt: index >= 0 ? new Date(Date.parse(offer.createdAt) + 24 * 3600 * 1000).toISOString() : offer.createdAt,
    task: offer.taskPreview
      ? { taskId: offer.taskPreview.taskId, title: offer.taskPreview.title, deadline: offer.taskPreview.deadline }
      : null,
  };
}

// ---- Zapytania ----
/** Odwzorowuje filtrowanie i paginację z GET /api/offers (zwraca tylko oferty Open). */
export function queryOffers(params: HttpParams, source: OfferDto[] = MOCK_OFFERS): PagedResult<OfferDto> {
  const search = (params.get('search') ?? '').trim().toLowerCase();
  const city = (params.get('city') ?? '').trim().toLowerCase();
  const workMode = params.get('workMode');
  const workDimension = params.get('workDimension');
  const categoryId = params.get('categoryId');
  const skillIds = (params.get('skillIds') ?? '').split(',').filter(Boolean);
  const page = Math.max(1, Number(params.get('page')) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(params.get('pageSize')) || 20));

  const filtered = source
    .filter((o) => o.status === 'Open')
    .filter((o) => !search || [o.title, o.description, o.position].some((t) => t.toLowerCase().includes(search)))
    .filter((o) => !city || o.city.toLowerCase().includes(city))
    .filter((o) => !workMode || o.workMode === workMode)
    .filter((o) => !workDimension || o.workDimension === workDimension)
    .filter((o) => !categoryId || o.category?.categoryId === categoryId)
    // Umiejętności łączymy OR. Kategoria, miasto, tryb, wymiar i szukanie zostają AND.
    .filter((o) => skillIds.length === 0 || skillIds.some((id) => o.taskPreview?.skills.some((s) => s.skillId === id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    items: filtered.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    totalCount: filtered.length,
  };
}
