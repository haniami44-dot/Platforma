# API Contract --- Platforma rekrutacyjna oparta na zadaniach

> Wersja: 1.1\
> Status: propozycja bazowa do implementacji MVP (uwzględnia decyzje MVP
> frontend/backend, zob. sekcja 17 "Zmiany w 1.1")\
> Backend: ASP.NET Core Web API\
> Baza danych: PostgreSQL\
> Źródło wymagań: `UserFlow.md`

## 1. Konwencje

-   Base path: `/api`.
-   Format danych: JSON (`application/json`), poza wysyłaniem plików
    (`multipart/form-data`).
-   Nazwy pól w JSON: `camelCase`. Nazwy enumów w JSON: stringi
    zapisane tak, jak w tabeli poniżej.
-   Identyfikatory: UUID.
-   Daty: ISO 8601 w UTC, np. `2026-12-11T11:30:00Z`.
-   Uwierzytelnianie: Google, Microsoft lub jednorazowy link e-mail.
    Backend wydaje ciasteczko sesyjne. Żądania zmieniające dane wymagają
    nagłówka `X-XSRF-TOKEN` z tokenem zwróconym przez `GET /api/auth/csrf`.
-   Autoryzacja: typ profilu `Student`, `Employer` oraz kontrola
    własności zasobów.
-   Błędy: format z sekcji 14. Błędy walidacji zwracaj jako `400` z
    polami i komunikatami.
-   Nie ufaj identyfikatorom właściciela przesyłanym przez klienta.
    `StudentId`, `EmployerId` i `EvaluatorId` ustalaj z zalogowanego
    użytkownika.
-   Wszystkie czasy i flagi związane z czasem (`startedAt`, `endsAt`,
    `submittedAt`, `isLate`) wylicza serwer i są one jedynym źródłem
    prawdy. Frontend używa ich wyłącznie do prezentacji (np. licznik
    czasu).
-   Listy z paginacją zwracają `PagedResult<T>`:
    `{ "items": [], "page": 1, "pageSize": 20, "totalCount": 0 }`.
    Parametry: `page` (domyślnie 1), `pageSize` (domyślnie 20,
    maksymalnie 100).
-   Domyślne sortowanie ofert: najnowsze na początku.

### Wartości enumów

| Enum                | Wartości                                                                  |
|---------------------|---------------------------------------------------------------------------|
| `OfferStatus`       | `Draft`, `Open`, `Closed`                                                 |
| `ApplicationStatus` | `NotStarted`, `InProgress`, `SubmittedForReview`, `ProcessFinished`       |
| `WorkMode`          | `Remote`, `Hybrid`, `OnSite`                                              |
| `WorkDimension`     | `FullTime`, `PartTime`, `Internship`                                      |
| `ProfileType`       | `Student`, `Employer` (lub `null`, gdy użytkownik nie ma jeszcze profilu) |
| Format pliku        | `pdf`, `docx`, `xlsx`, `pptx`, `png`, `jpg`, `zip`, `txt`, `py`, `cs`, `java`, `js`, `ts`, `sql`, `ipynb`, `csv`, `md`, `json`. Bez plików wykonywalnych. |

Status `UnderReview` nie występuje w MVP. Zakładka pracodawcy „Do
oceny" to aplikacje ze statusem `SubmittedForReview`.

### Stałe MVP

-   Maksymalna liczba plików w zgłoszeniu: **3**.
-   Domyślny limit rozmiaru **jednego** pliku: **10 MB**
    (`10485760` bajtów); konkretne zadanie może go zmniejszyć
    (`maxFileSizeBytes`).
-   Rubryka: dokładnie 4 poziomy (0--3) w każdym kryterium.

## 2. Uwierzytelnianie i użytkownik

-   `GET /api/auth/methods` zwraca dostępność metod logowania i stan powiązań konta.
-   `GET /api/auth/external/{provider}/start` rozpoczyna logowanie przez
    `google` lub `microsoft`. Parametr `link=true` rozpoczyna powiązanie z
    bieżącym kontem. Po powrocie użytkownik zatwierdza je przez
    `POST /api/auth/external/link`.
-   `POST /api/auth/email/request` przyjmuje `email`, opcjonalny `returnUrl`
    oraz tryb `login`, `external` albo `verify` i zwraca `202`.
    `POST /api/auth/email/confirm` przyjmuje `token` i zwraca `returnUrl`.
    Link jest jednorazowy, ważny 15 minut i wymaga przeglądarki, która go zamówiła.
-   `POST /api/auth/logout` unieważnia sesję i zwraca `204`.
-   `POST /api/auth/demo` nie przyjmuje e-maila ani hasła. Tworzy nową sesję
    i osobną kopię rekrutera „Firma DEMO” (oferty, zadania, rubryki i
    fikcyjni kandydaci). Kolejne kliknięcie po wylogowaniu dostaje inną
    kopię, więc testerzy nie nadpisują sobie ocen. Adresy kończą się na
    `@demo.jobproof.invalid` i nie działają w logowaniu e-mailem.
    Zalogowany zwykły użytkownik dostaje `409 DEMO_REQUIRES_LOGOUT`.
-   `POST /api/auth/demo/reset` przywraca dane tylko bieżącej kopii demo.
    Wymaga sesji tego konta. Kopie bez ważnej sesji, starsze niż 24 godziny,
    są usuwane przy kolejnym otwarciu demo. Zwykłe konta nie są ruszane.

### `GET /api/users/me`

Zwraca aktualnie zalogowanego użytkownika. Konto powstaje przy
potwierdzeniu pierwszego logowania. Użytkownik wybiera rolę przy
uzupełnianiu profilu (pierwsze `PUT /api/students/me` albo
`PUT /api/employers/me`).

**200**

``` json
{
  "userId": "0b8f6a40-3d1e-4a53-9c1e-1f1b6c7a0001",
  "email": "jan.kowalski@example.com",
  "firstName": "Jan",
  "lastName": "Kowalski",
  "profileType": "Student",
  "profileCompleted": true,
  "isDemo": false
}
```

-   `isDemo`: `true` tylko dla kopii otwartej przez `POST /api/auth/demo`.
-   `profileType`: `"Student"`, `"Employer"` albo `null` (nowe konto bez
    profilu).
-   `profileCompleted`: dla studenta `true`, gdy profil istnieje i
    `termsAcceptedAt` jest ustawione; dla pracodawcy `true`, gdy profil
    firmy istnieje; dla `profileType = null` zawsze `false`.

### `GET /api/students/me`

Pobiera profil studenta. Gdy użytkownik nie ma profilu studenta:
`404 NOT_FOUND`.

**200** (`StudentProfileDto`)

``` json
{
  "userId": "0b8f6a40-3d1e-4a53-9c1e-1f1b6c7a0001",
  "email": "jan.kowalski@example.com",
  "firstName": "Jan",
  "lastName": "Kowalski",
  "university": "Politechnika Warszawska",
  "fieldOfStudy": "Informatyka",
  "termsAcceptedAt": "2026-12-11T11:20:00Z"
}
```

### `PUT /api/students/me`

Tworzy lub aktualizuje własny profil studenta. Pierwsze wywołanie
ustawia typ profilu użytkownika na `Student`.

**Request**

``` json
{
  "firstName": "Jan",
  "lastName": "Kowalski",
  "university": "Politechnika Warszawska",
  "fieldOfStudy": "Informatyka",
  "termsAccepted": true
}
```

-   `firstName`, `lastName` --- wymagane.
-   `university`, `fieldOfStudy` --- opcjonalne.
-   `termsAccepted` --- wymagane `true` przy tworzeniu profilu; `false`
    daje `400 VALIDATION_ERROR`. Backend zapisuje `termsAcceptedAt`
    (czas serwera) przy pierwszej akceptacji.
-   Gdy użytkownik ma już profil pracodawcy:
    `409 PROFILE_TYPE_CONFLICT`.

**200** --- `StudentProfileDto` jak wyżej.

### `GET /api/employers/me`

Pobiera profil pracodawcy wraz z informacją o zatwierdzeniu konta.
Gdy brak profilu: `404 NOT_FOUND`.

**200** (`EmployerProfileDto`)

``` json
{
  "userId": "0b8f6a40-3d1e-4a53-9c1e-1f1b6c7a0002",
  "email": "anna.nowak@example.com",
  "companyName": "Example Sp. z o.o.",
  "companyDescription": "Opis firmy",
  "industry": "IT",
  "recruiterFirstName": "Anna",
  "recruiterLastName": "Nowak",
  "isApproved": true,
  "hasLogo": false
}
```

### `PUT /api/employers/me`

Tworzy lub aktualizuje własny profil pracodawcy. Pierwsze wywołanie
ustawia typ profilu użytkownika na `Employer`. Gdy użytkownik ma już
profil studenta: `409 PROFILE_TYPE_CONFLICT`.

**Request**

``` json
{
  "companyName": "Example Sp. z o.o.",
  "companyDescription": "Opis firmy",
  "industry": "IT",
  "recruiterFirstName": "Anna",
  "recruiterLastName": "Nowak"
}
```

**200** --- `EmployerProfileDto`. Pole `isApproved` jest tylko do
odczytu. Nowy profil jest zatwierdzany automatycznie. Aktualizacja profilu
zachowuje jego dotychczasowy status.

Publikowanie ofert jest dostępne dopiero po zatwierdzeniu konta
pracodawcy. Pole `hasLogo` mówi, czy zapisane jest logo firmy. Sam
plik nie jest częścią profilu.

### `GET /api/employers/me/logo`

Zwraca logo zalogowanego rekrutera (`image/png`, `image/jpeg` albo
`image/webp`). Gdy logo nie ma: `404 NOT_FOUND`.

### `PUT /api/employers/me/logo`

Zapisuje albo podmienia logo. Treść to `multipart/form-data` z jednym
polem `file`. Dozwolone są tylko PNG, JPG i WebP, najwyżej 1 MB. Typ
jest sprawdzany po bajtach pliku. Za duży plik: `400 FILE_TOO_LARGE`.
Inny format: `400 UNSUPPORTED_FILE_TYPE`. Sukces: `204`.

### `DELETE /api/employers/me/logo`

Usuwa logo zalogowanego rekrutera. Sukces: `204`. Gdy logo nie ma:
`404 NOT_FOUND`.

## 3. Oferty

### `OfferDto`

Wspólny kształt oferty zwracany przez `GET /api/offers` (element listy)
i `GET /api/offers/{offerId}`. Oferta ma dokładnie jedno zadanie
(`taskPreview`).

``` json
{
  "offerId": "5d1c0a62-0000-4000-8000-000000000001",
  "title": "Młodszy Analityk Danych",
  "description": "Opis oferty",
  "position": "Analityk danych",
  "city": "Warszawa",
  "workMode": "Hybrid",
  "workDimension": "Internship",
  "status": "Open",
  "applicationLimit": 30,
  "applicationsCount": 12,
  "applicationLimitReached": false,
  "createdAt": "2026-12-01T09:00:00Z",
  "employer": {
    "companyName": "Example Sp. z o.o.",
    "hasLogo": false
  },
  "category": {
    "categoryId": "c0000000-0000-4000-8000-000000000001",
    "name": "IT"
  },
  "taskPreview": {
    "taskId": "7a2b0c11-0000-4000-8000-000000000001",
    "title": "Analiza danych sprzedażowych",
    "preliminaryDescription": "Krótki opis zadania",
    "timeLimitMinutes": 120,
    "deadline": "2026-12-20T23:59:00Z",
    "responseFormat": ["pdf", "xlsx"],
    "maxFileSizeBytes": 10485760,
    "maxFiles": 3,
    "passThreshold": 60,
    "skills": [
      { "skillId": "50000000-0000-4000-8000-000000000001", "name": "Excel" },
      { "skillId": "50000000-0000-4000-8000-000000000002", "name": "Power BI" }
    ],
    "rubricPreview": [
      {
        "criterionId": "d0000000-0000-4000-8000-000000000001",
        "name": "Poprawność analizy",
        "description": "Zakres kryterium",
        "weight": 40,
        "sortOrder": 1,
        "levels": [
          { "levelNumber": 0, "description": "Brak realizacji" },
          { "levelNumber": 1, "description": "Częściowa realizacja" },
          { "levelNumber": 2, "description": "Poprawna realizacja" },
          { "levelNumber": 3, "description": "Bardzo dobra realizacja" }
        ]
      }
    ]
  }
}
```

Uwagi:

-   `taskPreview` **nigdy** nie zawiera `detailedDescription`.
-   `taskPreview` jest `null`, jeśli oferta (np. `Draft`) nie ma jeszcze
    zadania; oferty publiczne zawsze mają zadanie.
-   `applicationLimitReached` = `applicationLimit != null` oraz
    `applicationsCount >= applicationLimit` (wylicza backend).
-   `employer.companyName` pochodzi z profilu pracodawcy. `hasLogo` mówi,
    czy pod `GET /api/offers/{offerId}/logo` jest plik logo. Sam plik nie
    wchodzi do listy ofert. Brak logo to `404`. Widoczność jest taka sama
    jak przy odczycie oferty.
-   `rubricPreview` to widok dla studenta: kryteria, wagi i opisy
    poziomów (bez punktów, wynik wynika ze wzoru z sekcji 9).

### `GET /api/offers`

Lista opublikowanych ofert (`status = Open`) dla studentów i
niezalogowanych. Obsługuje filtrowanie i paginację. Oferty z osiągniętym
limitem zgłoszeń są zwracane (z `applicationLimitReached: true`).
Oferty konta demonstracyjnego nie pojawiają się na tej liście, w publicznym
podglądzie ani jako cel aplikacji kandydata. Właściciel kopii widzi je w panelu.

**Query params**

-   `search` --- tekst wyszukiwany w tytule, opisie lub stanowisku.
-   `city` --- miasto.
-   `workMode` --- `Remote`, `Hybrid`, `OnSite`.
-   `workDimension` --- `FullTime`, `PartTime`, `Internship`.
-   `categoryId` --- UUID kategorii.
-   `skillIds` --- lista UUID, np. `skillIds=id1,id2`. Oferta pasuje, gdy ma **którąkolwiek** z tych umiejętności (OR). Pozostałe filtry (`search`, `city`, `workMode`, `workDimension`, `categoryId`) łączą się z tym warunkiem i ze sobą przez AND.
-   `page`, `pageSize`.

**200** --- `PagedResult<OfferDto>`

``` json
{
  "items": [ { "offerId": "5d1c0a62-0000-4000-8000-000000000001", "...": "OfferDto jak wyżej" } ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1
}
```

### `GET /api/offers/{offerId}`

Szczegóły pojedynczej oferty: ten sam kształt `OfferDto`. Dla
niezalogowanego użytkownika i studenta zwraca wyłącznie oferty `Open`
(inaczej `404 NOT_FOUND`) oraz podgląd zadania bez `detailedDescription`.
Pracodawca-właściciel może pobrać także własną ofertę `Draft`/`Closed`.

### `GET /api/employers/me/offers`

Lista ofert zalogowanego pracodawcy we wszystkich statusach (`Draft`,
`Open`, `Closed`), np. do wyboru oferty przy tworzeniu zadania i do
sekcji „Twoje zadania" w panelu. Parametry: `status` (opcjonalnie),
`page`, `pageSize`.

**200** --- `PagedResult<EmployerOfferDto>`

``` json
{
  "items": [
    {
      "offerId": "5d1c0a62-0000-4000-8000-000000000001",
      "title": "Młodszy Analityk Danych",
      "status": "Open",
      "applicationLimit": 30,
      "applicationsCount": 12,
      "toReviewCount": 3,
      "createdAt": "2026-12-01T09:00:00Z",
      "updatedAt": "2026-12-05T10:00:00Z",
      "task": {
        "taskId": "7a2b0c11-0000-4000-8000-000000000001",
        "title": "Analiza danych sprzedażowych",
        "deadline": "2026-12-20T23:59:00Z"
      }
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1
}
```

`task` jest `null`, jeśli oferta nie ma jeszcze zadania.
`toReviewCount` to liczba aplikacji ze statusem `SubmittedForReview`.

### `POST /api/offers`

Tworzy ofertę w statusie `Draft`. Tylko zatwierdzony pracodawca.
Limit zgłoszeń (`applicationLimit`) jest polem oferty.
Opcjonalne `skillIds` zapisuje wybór przed utworzeniem zadania. Odpowiedź
zawiera wtedy `draftSkillIds`; po utworzeniu zadania wybór jest dostępny
w `taskPreview.skills`.

**Request**

``` json
{
  "title": "Młodszy Analityk Danych",
  "description": "Opis oferty",
  "position": "Analityk danych",
  "city": "Warszawa",
  "workMode": "Hybrid",
  "workDimension": "Internship",
  "applicationLimit": 30,
  "categoryId": "c0000000-0000-4000-8000-000000000001"
}
```

**201** --- `OfferDto`.

`title` to nagłówek oferty, `position` to stanowisko. Oba pola zostają w API i w bazie: przechowują różne informacje, a usunięcie `position` skasowałoby istniejące stanowiska, których nie ma w `title`.

### `PUT /api/offers/{offerId}`

Aktualizuje własną ofertę (te same pola co `POST`). Po pojawieniu się
aplikacji zmiany wpływające na warunki zadania powinny być ograniczone.
`skillIds` zastępuje wymagane umiejętności w szkicu bez zgłoszeń.
Usunięcie umiejętności odłącza ją od kryteriów, zachowując ich treść.

### `DELETE /api/offers/{offerId}`

Usuwa ofertę tylko wtedy, gdy nie ma aplikacji ani zgłoszeń. Gdy
aplikacje istnieją, odpowiedź to `409 INVALID_APPLICATION_STATE`. Ofertę
ze zgłoszeniami można zamknąć, ale nie usunąć.

### `POST /api/offers/{offerId}/publish`

Publikuje ofertę wraz z przypisanym zadaniem (`Draft` → `Open`). Wymaga
kompletnego zadania, rubryki (sekcja 8), zatwierdzonego konta
pracodawcy oraz przypisania każdej wymaganej umiejętności zadania do
co najmniej jednego kryterium. Brak takiego przypisania:
`409 INVALID_APPLICATION_STATE` z listą brakujących umiejętności.
Kryterium bez `skillId` jest dozwolone. Brak moderacji w MVP.

### `POST /api/offers/{offerId}/close`

Zamyka ofertę (`Closed`). Nie usuwa istniejących aplikacji.

## 4. Zadanie

Jedna oferta ma dokładnie jedno zadanie. `OfferId` w tabeli `Task` jest
unikalne.

### `GET /api/offers/{offerId}/task`

Pobiera zadanie w wersji podglądowej (`taskPreview` z sekcji 3):
tytuł, opis wstępny, limit czasu, termin, format odpowiedzi, wymagane
umiejętności i rubrykę. Nie zwraca szczegółowej treści zadania.

### `POST /api/offers/{offerId}/task`

Tworzy zadanie dla oferty, która jeszcze go nie ma. Jeśli pominięto
`skillIds`, zadanie przejmuje umiejętności zapisane w szkicu oferty.

**Request**

``` json
{
  "title": "Analiza danych sprzedażowych",
  "preliminaryDescription": "Przygotuj analizę przykładowego zbioru danych.",
  "detailedDescription": "Pełna treść zadania widoczna po rozpoczęciu.",
  "passThreshold": 60,
  "timeLimitMinutes": 120,
  "deadline": "2026-12-20T23:59:00Z",
  "responseFormat": ["pdf", "xlsx"],
  "maxFileSizeBytes": 10485760,
  "skillIds": ["50000000-0000-4000-8000-000000000001"],
  "requiredLevels": [
    { "skillId": "50000000-0000-4000-8000-000000000001", "requiredLevel": 1 }
  ]
}
```

-   `responseFormat` --- niepusta lista formatów z listy dozwolonych
    (sekcja 1). Dotyczy plików; link i odpowiedź tekstowa są zawsze
    dozwolone.
-   `maxFileSizeBytes` --- limit **jednego** pliku, od 1 do 10485760;
    domyślnie 10485760.
-   Liczba plików (3) jest stałą platformy.
-   Gdy oferta ma już zadanie: `409 TASK_ALREADY_EXISTS`.

**201** --- `TaskPreviewDto` (kształt `taskPreview` z sekcji 3); dla
właściciela dodatkowo pole `detailedDescription`.

### `GET /api/tasks/{taskId}`

Zwraca wyłącznie dane dostępne przed rozpoczęciem zadania
(`TaskPreviewDto`). Szczegółowa treść zadania nie jest ujawniana przez
ten endpoint (poza odpowiedzią dla właściciela-pracodawcy).

### `PUT /api/tasks/{taskId}`

Aktualizuje zadanie należące do pracodawcy (te same pola co `POST`).
Pominięcie `skillIds` zachowuje dotychczasowe umiejętności zadania.
Edycja po opublikowaniu jest zablokowana, jeśli istnieją aplikacje
(`409 INVALID_APPLICATION_STATE`).

### Szablony zadań

Szablon kopiuje się do zwykłego zadania, rubryki i materiałów wejściowych.
Po skopiowaniu edycja idzie istniejącymi `PUT /api/tasks/{taskId}` i
`PUT /api/tasks/{taskId}/rubric`. Jedna oferta nadal ma jedno zadanie.

### `GET /api/task-templates`

Tylko zalogowany pracodawca. Zwraca `{ templates, languages }`.
`languages` to umiejętności z kategorii „Języki obce” dostępne w katalogu.
`graderNote` jest kluczem oceny i nie trafia do kandydata.

### `POST /api/offers/{offerId}/task/from-template`

``` json
{ "templateId": "70000000-0000-4000-8000-000000000012", "languageSkillId": null }
```

Dla szablonu językowego `languageSkillId` jest wymagane i musi być
umiejętnością z katalogu języków. Wtedy kryteria językowe dostają ten
`SkillId`. Gdy oferta ma już zadanie: `409 TASK_ALREADY_EXISTS`.
Po utworzeniu zadania lista obejmuje umiejętności ze szkicu i z szablonu.
**201** ma ten sam kształt co utworzenie zadania.

### Materiały wejściowe

Osobno od plików rozwiązania. CSV, XLSX, PDF, PNG albo JPG. Najwyżej 3
pliki, każdy do 10 MB. Kandydat dostaje je dopiero po `POST .../start`.

-   `GET /api/tasks/{taskId}/materials` — właściciel zadania.
-   `POST /api/tasks/{taskId}/materials` — multipart, pole `file`.
-   `GET` i `DELETE /api/tasks/{taskId}/materials/{materialId}`.
-   `GET /api/applications/{applicationId}/materials/{materialId}` —
    dopiero gdy aplikacja jest rozpoczęta.
-   `GET /api/applications/{applicationId}` dodaje `materials`. Przed
    startem tablica jest pusta.

`TaskRequest` może mieć opcjonalne `graderNote`. Puste zapisuje się jako
null. Pole wraca tylko właścicielowi zadania, razem z `detailedDescription`.

## 5. Aplikacje i rozpoczęcie zadania

Aplikowanie to dwa kroki: `POST /api/tasks/{taskId}/applications`
(„Aplikuj"), następnie ekran „Zanim zaczniesz", a po jego zatwierdzeniu
`POST /api/applications/{applicationId}/start` („Rozpocznij").

Status aplikacji studenta względem zadania frontend ustala na podstawie
`GET /api/applications/me` (porównanie `taskId`). Nie ma osobnego
endpointu „czy już aplikowałem".

### `ApplicationSummaryDto`

``` json
{
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "taskId": "7a2b0c11-0000-4000-8000-000000000001",
  "taskTitle": "Analiza danych sprzedażowych",
  "offerId": "5d1c0a62-0000-4000-8000-000000000001",
  "offerTitle": "Młodszy Analityk Danych",
  "companyName": "Example Sp. z o.o.",
  "status": "ProcessFinished",
  "appliedAt": "2026-12-11T11:30:00Z",
  "startedAt": "2026-12-11T11:35:00Z",
  "endsAt": "2026-12-11T13:35:00Z",
  "submittedAt": "2026-12-11T13:20:00Z",
  "isLate": false,
  "submissionId": "b0000000-0000-4000-8000-000000000001",
  "invitedToNextStage": true,
  "evaluation": {
    "percentageResult": 60.0,
    "isPassed": true
  }
}
```

-   `startedAt`, `endsAt`: `null` przed startem (`NotStarted`).
-   `submittedAt`, `isLate`, `submissionId`: `null` przed wysłaniem.
-   `evaluation`: `null` do czasu wystawienia oceny.
-   `invitedToNextStage`: `false` do czasu decyzji pracodawcy.

### `POST /api/tasks/{taskId}/applications`

Student aplikuje na zadanie. Backend sprawdza, czy oferta jest otwarta,
limit nie został osiągnięty i student nie aplikował wcześniej. Wymaga
profilu studenta z zaakceptowanymi zgodami.

**Request:** pusty body.

**201** --- `ApplicationSummaryDto` (status `NotStarted`, pozostałe pola
czasowe `null`).

``` json
{
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "taskId": "7a2b0c11-0000-4000-8000-000000000001",
  "taskTitle": "Analiza danych sprzedażowych",
  "offerId": "5d1c0a62-0000-4000-8000-000000000001",
  "offerTitle": "Młodszy Analityk Danych",
  "companyName": "Example Sp. z o.o.",
  "status": "NotStarted",
  "appliedAt": "2026-12-11T11:30:00Z",
  "startedAt": null,
  "endsAt": null,
  "submittedAt": null,
  "isLate": null,
  "submissionId": null,
  "invitedToNextStage": false,
  "evaluation": null
}
```

Błędy: `409 APPLICATION_LIMIT_REACHED`, `409 ALREADY_APPLIED`,
`404 NOT_FOUND` (zadanie nie istnieje lub oferta nie jest `Open`),
`403 FORBIDDEN` (profil nie jest kompletny albo użytkownik nie jest
studentem).

### `GET /api/applications/me`

Lista aplikacji aktualnego studenta (`PagedResult<ApplicationSummaryDto>`,
sortowanie: `appliedAt` malejąco). To źródło prawdy dla ekranów
„Moje rekrutacje" i dla stanu przycisku na ekranie zadania.

### `GET /api/applications/{applicationId}`

Szczegóły aplikacji. Dostęp dla właściciela-studenta i pracodawcy
będącego właścicielem oferty.

**200** (`ApplicationDetailDto` = `ApplicationSummaryDto` + dane zadania)

``` json
{
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "taskId": "7a2b0c11-0000-4000-8000-000000000001",
  "taskTitle": "Analiza danych sprzedażowych",
  "offerId": "5d1c0a62-0000-4000-8000-000000000001",
  "offerTitle": "Młodszy Analityk Danych",
  "companyName": "Example Sp. z o.o.",
  "status": "InProgress",
  "appliedAt": "2026-12-11T11:30:00Z",
  "startedAt": "2026-12-11T11:35:00Z",
  "endsAt": "2026-12-11T13:35:00Z",
  "submittedAt": null,
  "isLate": null,
  "submissionId": null,
  "invitedToNextStage": false,
  "evaluation": null,
  "task": {
    "preliminaryDescription": "Przygotuj analizę przykładowego zbioru danych.",
    "timeLimitMinutes": 120,
    "deadline": "2026-12-20T23:59:00Z",
    "responseFormat": ["pdf", "xlsx"],
    "maxFileSizeBytes": 10485760,
    "maxFiles": 3,
    "passThreshold": 60
  },
  "detailedDescription": "Pełna treść zadania..."
}
```

**`detailedDescription` jest `null` (lub pominięte), dopóki aplikacja ma
status `NotStarted`.** Backend zwraca ją studentowi dopiero po
`POST .../start`. `endsAt` pozwala odtworzyć licznik czasu po
odświeżeniu strony. `materials` przed startem jest pustą tablicą. Po
starcie zawiera nazwy plików wejściowych pracodawcy.

### `POST /api/applications/{applicationId}/start`

Rozpoczyna zadanie. Dozwolone tylko dla właściciela aplikacji i tylko
raz (status `NotStarted` → `InProgress`). W innym statusie:
`409 INVALID_APPLICATION_STATE`.

**Request:** pusty body.

**200**

``` json
{
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "status": "InProgress",
  "startedAt": "2026-12-11T11:35:00Z",
  "endsAt": "2026-12-11T13:35:00Z",
  "detailedDescription": "Pełna treść zadania..."
}
```

`Task.Deadline` to termin oddania zadania. Jeśli go ustawiono, od tego
momentu `POST .../start` zwraca `409 INVALID_APPLICATION_STATE`.
Backend wylicza `endsAt` jako wcześniejszą z dat: `startedAt + timeLimitMinutes`
i `Task.Deadline`. Bez terminu oddania obowiązuje sam limit czasu.
Frontend wyświetla licznik na podstawie `endsAt`. Wysłanie po `endsAt`
pozostaje możliwe i otrzymuje `isLate: true`.

## 6. Zgłoszenie i pliki

Zgłoszenie składa się z: odpowiedzi tekstowej (`description`), linku
(`link`) i do 3 plików (`files`). **Wymagane jest co najmniej jedno z
tych trzech.**

### `POST /api/applications/{applicationId}/submission`

Wysyła finalne zgłoszenie wraz z plikami. Jeden request kończy pracę nad
zadaniem; po wysłaniu nie ma edycji ani usuwania/dodawania załączników
(brak endpointów `PUT`/`DELETE`). Endpoint przyjmuje
`multipart/form-data`.

Pola formularza:

-   `description` --- opcjonalna odpowiedź tekstowa (maks. 10000 znaków).
-   `link` --- opcjonalny adres URL (`http`/`https`, maks. 2000 znaków).
-   `files` --- od 0 do 3 plików (powtarzane pole `files`); każdy plik
    musi mieć dozwolony format (`Task.responseFormat`) i rozmiar do
    `maxFileSizeBytes` (domyślnie 10 MB).

Backend:

1.  Weryfikuje właściciela aplikacji i status `InProgress`.
2.  Sprawdza, że przesłano co najmniej jedno z: `description`, `link`,
    plik.
3.  Sprawdza liczbę plików (maks. 3), dozwolone formaty, rzeczywisty typ
    pliku i rozmiar każdego pliku.
4.  Zapisuje pliki w prywatnym storage.
5.  Zapisuje `SubmittedAt` według zegara serwera.
6.  Wylicza `IsLate` jako `SubmittedAt > EndsAt`.
7.  Zmienia status aplikacji na `SubmittedForReview`.
8.  Blokuje dalszą edycję.

Wysłanie po upływie limitu czasu jest dozwolone, ale zgłoszenie
otrzymuje flagę `isLate: true`.

**201** (`SubmissionDto`)

``` json
{
  "submissionId": "b0000000-0000-4000-8000-000000000001",
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "description": "Krótki opis rozwiązania.",
  "link": "https://example.com/moje-rozwiazanie",
  "submittedAt": "2026-12-11T13:42:00Z",
  "isLate": true,
  "status": "SubmittedForReview",
  "attachments": [
    {
      "attachmentId": "f0000000-0000-4000-8000-000000000001",
      "fileName": "analiza.xlsx",
      "contentType": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "fileSizeBytes": 204800
    }
  ]
}
```

Błędy:

-   `400 VALIDATION_ERROR` --- zgłoszenie puste, więcej niż 3 pliki,
    niepoprawny `link`, zbyt długi tekst.
-   `413 FILE_TOO_LARGE` --- plik przekracza limit rozmiaru.
-   `415 UNSUPPORTED_FILE_TYPE` --- niedozwolony format pliku.
-   `409 SUBMISSION_ALREADY_EXISTS` --- zgłoszenie już wysłane.
-   `409 INVALID_APPLICATION_STATE` --- status inny niż `InProgress`.

W `details` błędów `413` i `415` backend zwraca nazwę pliku
(`{ "fileName": "..." }`), aby frontend mógł wskazać problematyczny plik.

### `GET /api/applications/{applicationId}/submission`

Pobiera zgłoszenie (`SubmissionDto`). Dostęp dla studenta będącego
właścicielem aplikacji i pracodawcy będącego właścicielem oferty.
Brak zgłoszenia: `404 NOT_FOUND`.

### `GET /api/submissions/{submissionId}/attachments/{attachmentId}`

Pobiera plik po sprawdzeniu uprawnień. Nie udostępniaj publicznych,
nieautoryzowanych URL-i do plików.

## 7. Kategorie i umiejętności

### `GET /api/categories`

**200** --- kategorie, które mają co najmniej jedną umiejętność dostępną przy nowym zadaniu (bez paginacji). Kategorie bez takiej umiejętności zostają w bazie, ale nie wracają na tej liście.

``` json
{
  "items": [
    { "categoryId": "c0000000-0000-4000-8000-000000000001", "name": "IT", "description": "Technologie informacyjne" }
  ]
}
```

### `GET /api/skills`

Umiejętności dostępne przy tworzeniu nowego zadania. Obsługuje `categoryId` i `search`. **200** (bez
paginacji). Umiejętności wycofane z katalogu MVP nie są na tej liście, ale ich wiersze i powiązania (zadania, rubryki, deklaracje, wyniki) zostają. Zapis nowego zadania z taką umiejętnością jest odrzucany. Zapis istniejącego zadania może ją zachować, jeśli już do niego należy.

``` json
{
  "items": [
    {
      "skillId": "50000000-0000-4000-8000-000000000001",
      "name": "Excel",
      "categoryId": "c0000000-0000-4000-8000-000000000001"
    }
  ]
}
```

### Umiejętności studenta

Oba endpointy wymagają zalogowania i profilu studenta.

-   `GET /api/students/me/skills` --- zwraca umiejętności zadeklarowane
    oraz potwierdzone oceną. Potwierdzenie powstaje tylko wtedy, gdy
    kryteria rubryki miały przypisany skill. Wynik skilla w zadaniu to
    średnia arytmetyczna procentów tych kryteriów (`poziom / 3 * 100`),
    bez wag. Średnia na profilu to średnia tych obserwacji. Nie ma progu
    zaliczenia. Skill tylko zadeklarowany ma `averageScore: null` i pustą
    listę `tasks`.

``` json
{
  "items": [
    {
      "skillId": "50000000-0000-4000-8000-000000000003",
      "name": "Python",
      "category": "IT",
      "declaredLevel": 1,
      "averageScore": 72.25,
      "evaluatedTasksCount": 2,
      "tasks": [
        { "taskId": "7a2b0c11-0000-4000-8000-000000000001", "title": "Zadanie 1", "score": 66.7 },
        { "taskId": "7a2b0c11-0000-4000-8000-000000000002", "title": "Zadanie 2", "score": 77.8 }
      ]
    }
  ]
}
```

-   `PUT /api/students/me/skills` --- aktualizuje wyłącznie deklarowane
    umiejętności (`StudentSkill`) i poziomy deklarowane (0--3).
    Zastępuje całą listę deklaracji. Pusta lista usuwa wszystkie deklaracje.
    Odpowiedź **200** ma ten sam format co GET.
    Wyniki skilli wylicza backend przy zapisie oceny i trzyma w
    `student_skill_evidence`. Nie ma endpointu, który pozwala je ustawić ręcznie.

``` json
{
  "items": [
    { "skillId": "50000000-0000-4000-8000-000000000003", "declaredLevel": 1 }
  ]
}
```

## 8. Rubryka oceny

Każde zadanie ma rubrykę: kryteria z wagami, a każde kryterium ma
**dokładnie 4 poziomy** o numerach 0, 1, 2, 3 (0 = najniższy). Suma wag
kryteriów musi wynosić 100.

### `GET /api/tasks/{taskId}/rubric`

Zwraca kryteria, wagi i poziomy oceny. Student widzi podgląd przed
aplikacją, a pracodawca pełną konfigurację (z `criterionLevelId`).

**200**

``` json
{
  "taskId": "7a2b0c11-0000-4000-8000-000000000001",
  "criteria": [
    {
      "criterionId": "d0000000-0000-4000-8000-000000000001",
      "name": "Poprawność działania",
      "description": "Czy rozwiązanie spełnia wymagania.",
      "weight": 40,
      "sortOrder": 1,
      "skillId": null,
      "levels": [
        { "criterionLevelId": "10000000-0000-4000-8000-000000000001", "levelNumber": 0, "description": "Nie spełnia głównych wymagań" },
        { "criterionLevelId": "10000000-0000-4000-8000-000000000002", "levelNumber": 1, "description": "Spełnia część wymagań" },
        { "criterionLevelId": "10000000-0000-4000-8000-000000000003", "levelNumber": 2, "description": "Spełnia większość wymagań, drobne błędy" },
        { "criterionLevelId": "10000000-0000-4000-8000-000000000004", "levelNumber": 3, "description": "Spełnia wszystkie wymagania, w tym przypadki brzegowe" }
      ]
    }
  ]
}
```

`criterionLevelId` jest zwracane pracodawcy-właścicielowi i w
odpowiedzi oceny; w podglądzie dla studenta (`rubricPreview`) nie jest
wymagane.

### `PUT /api/tasks/{taskId}/rubric`

Tworzy lub aktualizuje rubrykę przed publikacją zadania.

**Request**

``` json
{
  "criteria": [
    {
      "name": "Poprawność działania",
      "description": "Czy rozwiązanie spełnia wymagania.",
      "weight": 40,
      "sortOrder": 1,
      "skillId": null,
      "levels": [
        { "levelNumber": 0, "description": "Nie spełnia głównych wymagań" },
        { "levelNumber": 1, "description": "Spełnia część wymagań" },
        { "levelNumber": 2, "description": "Spełnia większość wymagań, drobne błędy" },
        { "levelNumber": 3, "description": "Spełnia wszystkie wymagania, w tym przypadki brzegowe" }
      ]
    }
  ]
}
```

Walidacja (`400 VALIDATION_ERROR`): co najmniej jedno kryterium; każde
kryterium ma dokładnie 4 poziomy o numerach 0, 1, 2, 3; suma wag równa
100. `skillId` jest opcjonalne: `null` albo jedna umiejętność tego
zadania. Kilka kryteriów może mieć ten sam `skillId`. Umiejętność spoza
zadania jest odrzucana. Po opublikowaniu zadania rubryka jest
zablokowana, jeśli istnieją aplikacje (`409 INVALID_APPLICATION_STATE`).

## 9. Ocena zgłoszenia

### Wzór wyniku

Backend oblicza wynik z poziomów i wag (frontend go nie liczy):

```
wynik % = suma po kryteriach ( waga_i * poziom_i / 3 )
```

Kryterium bez `skillId` wchodzi do tego wyniku ogólnego i nie jest
liczone przy żadnej konkretnej umiejętności. Przypisanie skillu nie
zmienia wzoru ogólnego.

Wynik skilla w tym samym zadaniu jest osobny: średnia arytmetyczna
`poziom / 3 * 100` po kryteriach przypisanych do tego skilla, bez wag,
zaokrąglona do 2 miejsc. Zapis oceny i te wyniki dzieją się w jednej
transakcji. Ponowny zapis tej samej aplikacji zastępuje poprzednie
obserwacje. Zadania ocenione wcześniej, bez przypisania skilli do
kryteriów, nie dostają wyników wstecz.

gdzie suma wag wynosi 100, a `poziom_i` to wybrany `levelNumber`
(0--3). Wynik jest zaokrąglany do 2 miejsc po przecinku.
`isPassed = wynik >= passThreshold`. `contribution` kryterium to
`waga_i * poziom_i / 3`.

Przykład (rubryka z `RubrykaPrzyklad.png`, `passThreshold` = 60):

| Kryterium             | Waga | Wybrany poziom | Udział poziomu | Wkład (`contribution`) |
|-----------------------|-----:|---------------:|---------------:|-----------------------:|
| Poprawność działania  |   40 |              3 |           100% |                  40.00 |
| Wydajność kodu        |   20 |              2 |        66,67%  |                  13.33 |
| Czytelność kodu       |   20 |              1 |        33,33%  |                   6.67 |
| Obsługa błędów        |   20 |              0 |             0% |                   0.00 |
| **Wynik zadania**     |  100 |                |                |              **60.00** |

`percentageResult = 60.00`, `isPassed = true` (60 >= 60).

### `POST /api/submissions/{submissionId}/evaluation`

Pracodawca ocenia zgłoszenie. Tylko właściciel oferty może wystawić
ocenę. Jedna ocena na zgłoszenie.

**Request**

``` json
{
  "criterionEvaluations": [
    {
      "criterionId": "d0000000-0000-4000-8000-000000000001",
      "criterionLevelId": "10000000-0000-4000-8000-000000000004",
      "comment": "Wszystkie przypadki brzegowe obsłużone."
    }
  ],
  "feedback": "Ogólna informacja zwrotna dla studenta."
}
```

Wymagania:

-   Dokładnie jeden wpis dla każdego kryterium zadania.
-   `criterionLevelId` musi należeć do wskazanego `criterionId`.
-   `comment` do kryterium jest **opcjonalny**, bez minimalnej długości
    (maks. 200 znaków). Można pominąć lub przesłać `null`/pusty tekst.
-   `feedback` (ogólny) jest **opcjonalny**, bez minimalnej długości
    (maks. 2000 znaków).
-   Backend oblicza wynik wg wzoru powyżej. Nie przyjmuj wyniku
    procentowego od klienta.
-   Backend ustawia `IsPassed` porównując wynik z `Task.PassThreshold`.
-   Backend ustawia `EvaluatorId` z aktualnego użytkownika.
-   Zgłoszenie musi mieć aplikację w statusie `SubmittedForReview`
    (inaczej `409 INVALID_APPLICATION_STATE`).
-   Po zapisaniu oceny aplikacja przechodzi do `ProcessFinished`.
-   Nie można wystawić drugiej oceny dla tego samego zgłoszenia
    (`409 EVALUATION_ALREADY_EXISTS`).

**201** (`EvaluationDto`)

``` json
{
  "evaluationId": "e0000000-0000-4000-8000-000000000001",
  "submissionId": "b0000000-0000-4000-8000-000000000001",
  "percentageResult": 60.0,
  "isPassed": true,
  "passThreshold": 60,
  "feedback": "Ogólna informacja zwrotna dla studenta.",
  "evaluatedAt": "2026-12-12T10:00:00Z",
  "criteria": [
    {
      "criterionId": "d0000000-0000-4000-8000-000000000001",
      "name": "Poprawność działania",
      "weight": 40,
      "levelNumber": 3,
      "levelDescription": "Spełnia wszystkie wymagania, w tym przypadki brzegowe",
      "contribution": 40.0,
      "comment": "Wszystkie przypadki brzegowe obsłużone."
    },
    {
      "criterionId": "d0000000-0000-4000-8000-000000000002",
      "name": "Wydajność kodu",
      "weight": 20,
      "levelNumber": 2,
      "levelDescription": "Działa, ale są miejsca do optymalizacji",
      "contribution": 13.33,
      "comment": null
    }
  ]
}
```

`feedback` i `comment` mogą być `null`.

### `GET /api/submissions/{submissionId}/evaluation`

Pobiera ocenę w kształcie `EvaluationDto` (z podziałem na kryteria).
Ocena jest dostępna studentowi-właścicielowi od chwili wystawienia (nie
ma etapu szkicu) oraz pracodawcy-właścicielowi. Brak oceny:
`404 NOT_FOUND`.

## 10. Zaproszenie do kolejnego etapu

### `POST /api/applications/{applicationId}/next-stage`

Pracodawca oznacza zaproszenie studenta do kolejnego etapu. Możliwe
również wtedy, gdy `IsPassed` jest `false`. Wymaga statusu
`ProcessFinished` (`409 INVALID_APPLICATION_STATE` w przeciwnym razie).

**Request**

``` json
{
  "invited": true
}
```

**200**

``` json
{
  "applicationId": "a0000000-0000-4000-8000-000000000001",
  "invitedToNextStage": true,
  "updatedAt": "2026-12-12T10:05:00Z"
}
```

To wyłącznie informacja o przejściu do dalszego procesu. Kolejne etapy
rekrutacji odbywają się poza platformą. Student widzi wartość w
`invitedToNextStage` w `ApplicationSummaryDto`.

## 11. Panel pracodawcy

### `GET /api/employers/me/applications`

Lista aplikacji do ofert aktualnego pracodawcy
(`PagedResult<EmployerApplicationDto>`).

**Query params**

-   `offerId` --- opcjonalny filtr oferty.
-   `status` --- opcjonalny status aplikacji. Zakładka „Do oceny" =
    `status=SubmittedForReview`.
-   `sort` --- `result` (wynik), `appliedAt` (data zgłoszenia, domyślnie),
    `duration` (czas od startu do wysłania), `status` (grupowanie:
    `NotStarted`, `InProgress`, `SubmittedForReview`, `ProcessFinished`),
    `name` (nazwisko, potem imię).
-   `direction` --- `asc` albo `desc`. Domyślnie `desc` dla `result` i
    `appliedAt`, `asc` dla pozostałych.
-   `page`, `pageSize`.

Sortowanie jest po stronie serwera, przed paginacją, i jest stabilne
(`applicationId` jako ostatni klucz). Zgłoszenie bez oceny nie jest
traktowane jako 0%: przy `sort=result` nieocenione są zawsze na końcu,
w obu kierunkach. To samo dotyczy `duration`, gdy brakuje czasu startu
albo wysłania. Wewnątrz grupy statusu kolejność to data zgłoszenia od
najnowszych.

**200**

``` json
{
  "items": [
    {
      "applicationId": "a0000000-0000-4000-8000-000000000001",
      "student": {
        "firstName": "Anna",
        "lastName": "Kowalska",
        "email": "anna@example.pl"
      },
      "offerId": "5d1c0a62-0000-4000-8000-000000000001",
      "offerTitle": "Młodszy Analityk Danych",
      "taskTitle": "Analiza danych sprzedażowych",
      "status": "SubmittedForReview",
      "appliedAt": "2026-12-11T11:30:00Z",
      "startedAt": "2026-12-11T11:35:00Z",
      "submittedAt": "2026-12-11T13:20:00Z",
      "isLate": false,
      "submissionId": "b0000000-0000-4000-8000-000000000001",
      "percentageResult": null,
      "invitedToNextStage": false
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1
}
```

Endpoint nie może zwracać aplikacji należących do innych pracodawców.
Statystyki panelu (aktywne, rozpoczęte, do oceny, nowe dziś) liczy
frontend na podstawie tej listy i `GET /api/employers/me/offers`.

## 12. Powiadomienia --- po pierwszym przepływie

Powiadomienia w interfejsie są poza pierwszym przepływem frontendu.
Endpointy zostają w kontrakcie.

-   `GET /api/notifications` --- lista powiadomień aktualnego
    użytkownika.
-   `PUT /api/notifications/{notificationId}/read` --- oznacza własne
    powiadomienie jako przeczytane.

Powiadomienie powstaje co najmniej po wystawieniu oceny i po oznaczeniu
zaproszenia do kolejnego etapu.

## 13. Pliki --- reguły w skrócie

| Reguła                         | Wartość                                              |
|--------------------------------|------------------------------------------------------|
| Maks. liczba plików            | 3                                                    |
| Maks. rozmiar jednego pliku    | domyślnie 10 MB (`maxFileSizeBytes` zadania)         |
| Dozwolone formaty              | `pdf`, `docx`, `xlsx`, `pptx`, `png`, `jpg`, `zip`, `txt`, `py`, `cs`, `java`, `js`, `ts`, `sql`, `ipynb`, `csv`, `md`, `json` (w ramach `Task.responseFormat`). Bez plików wykonywalnych. |
| Dodatkowo                      | link (`link`), odpowiedź tekstowa (`description`)    |
| Materiały wejściowe pracodawcy | osobno od rozwiązania: `csv`, `xlsx`, `pdf`, `png`, `jpg`; 3 pliki, 10 MB |
| Wymagane                       | co najmniej jedno z: plik, link, tekst               |
| Edycja po wysłaniu             | niedozwolona                                         |

Frontend waliduje format i rozmiar wyłącznie dla wygody użytkownika
(czytelny komunikat, ostrzeżenie o limicie). Ostateczna walidacja należy
do backendu.

## 14. Kody błędów

  -----------------------------------------------------------------------------
  HTTP                    Kod                           Znaczenie
  ----------------------- ----------------------------- -----------------------
  400                     `VALIDATION_ERROR`            Niepoprawne dane
                                                        wejściowe

  401                     `UNAUTHORIZED`                Brak lub nieprawidłowy
                                                        token

  403                     `FORBIDDEN`                   Brak uprawnień do
                                                        zasobu

  404                     `NOT_FOUND`                   Zasób nie istnieje lub
                                                        nie jest widoczny dla
                                                        użytkownika

  409                     `APPLICATION_LIMIT_REACHED`   Osiągnięto limit
                                                        aplikacji

  409                     `ALREADY_APPLIED`             Student aplikował już
                                                        na to zadanie

  409                     `TASK_ALREADY_EXISTS`         Oferta ma już
                                                        przypisane zadanie

  409                     `SUBMISSION_ALREADY_EXISTS`   Zgłoszenie zostało już
                                                        wysłane

  409                     `EVALUATION_ALREADY_EXISTS`   Zgłoszenie zostało już
                                                        ocenione

  409                     `INVALID_APPLICATION_STATE`   Operacja niedozwolona w
                                                        aktualnym statusie

  409                     `PROFILE_TYPE_CONFLICT`       Użytkownik ma już
                                                        profil innego typu

  413                     `FILE_TOO_LARGE`              Plik przekracza limit
                                                        rozmiaru

  415                     `UNSUPPORTED_FILE_TYPE`       Niedozwolony format
                                                        pliku
  -----------------------------------------------------------------------------

Format błędu:

``` json
{
  "code": "APPLICATION_LIMIT_REACHED",
  "message": "Limit zgłoszeń dla tej oferty został osiągnięty.",
  "details": null
}
```

Dla `VALIDATION_ERROR` pole `details` zawiera błędy per pole:

``` json
{
  "code": "VALIDATION_ERROR",
  "message": "Niepoprawne dane.",
  "details": {
    "termsAccepted": ["Wymagana jest akceptacja warunków."]
  }
}
```

Frontend wyświetla własne polskie komunikaty na podstawie `code`;
`message` służy jako rezerwa.

## 15. Reguły bezpieczeństwa i implementacyjne

1.  Każdy endpoint zasobu sprawdza właściciela lub uprawnienia roli po
    stronie backendu.
2.  Nie zwracaj szczegółowej treści zadania przed
    `POST /api/applications/{id}/start`.
3.  Czas rozpoczęcia, koniec limitu i czas wysłania ustala serwer, nie
    przeglądarka.
4.  Limit aplikacji sprawdzaj w transakcji z odpowiednią ochroną przed
    równoczesnymi zgłoszeniami.
5.  Upload waliduj po stronie serwera: liczbę plików, rozmiar,
    rozszerzenie, MIME type oraz zawartość, jeśli to możliwe.
6.  Pliki przechowuj poza publicznym katalogiem aplikacji i udostępniaj
    przez autoryzowany endpoint.
7.  Po wysłaniu zgłoszenia blokuj zmianę opisu, linku i załączników.
8.  Wynik oceny i `IsPassed` oblicza backend na podstawie rubryki i
    wzoru z sekcji 9.
9.  Zmiana statusów aplikacji powinna następować w kontrolowanych
    operacjach domenowych, a nie przez dowolny `PUT` statusu.
10. Operacje krytyczne (utworzenie aplikacji, wysłanie zgłoszenia,
    ocena) powinny być transakcyjne.
11. Loguj zdarzenia administracyjne i istotne zmiany statusów, nie
    zapisując w logach tokenów ani zawartości prywatnych plików.
12. Nie implementuj automatycznego rankingu kandydatów jako decyzji
    systemu. Ewentualne funkcje AI mogą wspierać człowieka, ale decyzja
    rekrutacyjna pozostaje po stronie pracodawcy.

## 16. Otwarte decyzje dla backend developera

1.  **Konfiguracja wdrożenia:** rejestracje Google i Microsoft, publiczny
    adres aplikacji i serwer SMTP. Frontend i API korzystają z jednego
    publicznego adresu. W trybie lokalnym `/api` przekazuje proxy Angulara.

Filtr `skillIds` łączy wskazane umiejętności operatorem OR. Pozostałe filtry listy ofert zostają AND.
`city` i `search` dopasowują fragment tekstu bez rozróżniania wielkości
liter. Limity tekstu wynoszą 10000 znaków dla odpowiedzi, 2000 dla
ogólnego feedbacku i 200 dla komentarza do kryterium.

## 17. Zakres MVP i kolejność implementacji

1.  Logowanie przez Google, Microsoft lub e-mail oraz profile Student/Employer.
2.  Kategorie, umiejętności i filtrowanie ofert.
3.  Tworzenie oferty i jednego przypisanego zadania wraz z rubryką.
4.  Publikacja i przeglądanie ofert.
5.  Aplikowanie, rozpoczęcie zadania i ujawnienie szczegółowej treści.
6.  Wysłanie zgłoszenia (pliki, link, tekst) i obsługa spóźnienia.
7.  Panel pracodawcy („Do oceny"), ocena rubrykowa i informacja
    zwrotna.
8.  Zaproszenie do kolejnego etapu.

Po MVP: powiadomienia w UI, umiejętności potwierdzone i profil
kompetencji, szablony zadań, moderacja.

### Zmiany w 1.1

-   Konto powstaje przy pierwszym `GET /api/users/me`; `profileType` może
    być `null`; rola wybierana przy uzupełnianiu profilu;
    `PROFILE_TYPE_CONFLICT`.
-   Profil studenta: `firstName`, `lastName`, `termsAccepted`,
    `termsAcceptedAt`.
-   Pełne DTO i przykłady: `OfferDto`, `EmployerOfferDto`,
    `ApplicationSummaryDto`, `ApplicationDetailDto`, `SubmissionDto`,
    `EvaluationDto`, `EmployerApplicationDto`.
-   Dodane: `GET /api/employers/me/offers`, `employer.companyName` w
    ofercie, `maxFiles`, `endsAt` w aplikacji.
-   Usunięty status `UnderReview`.
-   Zgłoszenie: do 3 plików (10 MB każdy), `link`, `description` (tekst).
-   Rubryka: dokładnie 4 poziomy (0--3), bez `points`; wzór wyniku i
    przykład liczbowy.
-   Komentarz do kryterium i ogólny feedback opcjonalne (bez minimum).
-   Powiadomienia, umiejętności potwierdzone, szablony i moderacja
    oznaczone jako po MVP.
-   Nowa sekcja „Otwarte decyzje dla backend developera".
