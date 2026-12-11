# API Contract --- Platforma rekrutacyjna oparta na zadaniach

> Wersja: 1.0\
> Status: propozycja bazowa do implementacji MVP\
> Backend: ASP.NET Core Web API\
> Baza danych: PostgreSQL\
> Źródło wymagań: `UserFlow.md`

## 1. Konwencje

-   Base path: `/api`.
-   Format danych: JSON (`application/json`), poza wysyłaniem plików
    (`multipart/form-data`).
-   Identyfikatory: UUID.
-   Daty: ISO 8601 w UTC, np. `2026-12-11T11:30:00Z`.
-   Uwierzytelnianie: Microsoft identity provider; API przyjmuje i
    weryfikuje token Bearer.
-   Autoryzacja: role/typ profilu `Student`, `Employer`, `Admin` oraz
    kontrola własności zasobów.
-   Błędy walidacji zwracaj jako `400` z czytelnymi polami i
    komunikatami.
-   Nie ufaj identyfikatorom właściciela przesyłanym przez klienta.
    `StudentId`, `EmployerId` i `EvaluatorId` ustalaj z zalogowanego
    użytkownika.
-   Listy powinny obsługiwać paginację: `page` (domyślnie 1), `pageSize`
    (domyślnie 20, maksymalnie 100).
-   Domyślne sortowanie ofert: najnowsze na początku.

## 2. Uwierzytelnianie i użytkownik

### `GET /api/users/me`

Zwraca aktualnie zalogowanego użytkownika i typ profilu.

**200**

``` json
{
  "userId": "uuid",
  "email": "student@example.com",
  "firstName": "Jan",
  "lastName": "Kowalski",
  "profileType": "Student",
  "profileCompleted": true
}
```

### `GET /api/students/me`

Pobiera profil studenta.

### `PUT /api/students/me`

Tworzy lub aktualizuje własny profil studenta.

**Request**

``` json
{
  "university": "Politechnika Warszawska",
  "fieldOfStudy": "Informatyka"
}
```

### `GET /api/employers/me`

Pobiera profil pracodawcy wraz z informacją o zatwierdzeniu konta.

### `PUT /api/employers/me`

Tworzy lub aktualizuje własny profil pracodawcy.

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

Publikowanie ofert jest dostępne dopiero po zatwierdzeniu konta
pracodawcy.

## 3. Oferty

### `GET /api/offers`

Lista opublikowanych ofert dla studentów. Endpoint obsługuje filtrowanie
i paginację.

**Query params** - `search` --- tekst wyszukiwany w tytule, opisie lub
stanowisku. - `city` --- miasto. - `workMode` --- `Remote`, `Hybrid`,
`OnSite`. - `workDimension` --- `FullTime`, `PartTime`, `Internship`. -
`categoryId` --- UUID kategorii. - `skillIds` --- lista UUID, np.
`skillIds=id1,id2`. - `page`, `pageSize`.

**200**

``` json
{
  "items": [
    {
      "offerId": "uuid",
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
      "category": {
        "categoryId": "uuid",
        "name": "IT"
      },
      "taskPreview": {
        "taskId": "uuid",
        "title": "Analiza danych sprzedażowych",
        "preliminaryDescription": "Krótki opis zadania",
        "timeLimitMinutes": 120,
        "deadline": "2026-12-20T23:59:00Z",
        "responseFormat": ["pdf", "xlsx"],
        "maxFileSizeBytes": 10485760,
        "skills": ["Excel", "Power BI"],
        "rubricPreview": [
          {
            "criterionId": "uuid",
            "name": "Poprawność analizy",
            "description": "Zakres kryterium",
            "weight": 40,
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
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1
}
```

### `GET /api/offers/{offerId}`

Szczegóły pojedynczej oferty. Dla niezalogowanego użytkownika i studenta
zwraca wyłącznie publiczne dane oraz podgląd zadania. Nie zwraca
`DetailedDescription`.

### `POST /api/offers`

Tworzy ofertę w statusie `Draft`. Tylko zatwierdzony pracodawca.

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
  "categoryId": "uuid"
}
```

### `PUT /api/offers/{offerId}`

Aktualizuje własną ofertę. Po pojawieniu się aplikacji zmiany wpływające
na warunki zadania powinny być ograniczone.

### `DELETE /api/offers/{offerId}`

Usuwa ofertę tylko wtedy, gdy nie ma aplikacji ani zgłoszeń. W
pozostałych przypadkach użyj zamknięcia oferty zamiast fizycznego
usunięcia.

### `POST /api/offers/{offerId}/publish`

Publikuje ofertę wraz z przypisanym zadaniem. Wymaga kompletnego
zadania, rubryki i zatwierdzonego konta pracodawcy.

### `POST /api/offers/{offerId}/close`

Zamyka ofertę. Nie usuwa istniejących aplikacji.

## 4. Zadanie

Jedna oferta ma dokładnie jedno zadanie. `OfferId` w tabeli `Task` jest
unikalne.

### `GET /api/offers/{offerId}/task`

Pobiera zadanie w wersji podglądowej: tytuł, opis wstępny, limit czasu,
termin, format odpowiedzi, wymagane umiejętności i rubrykę. Nie zwraca
szczegółowej treści zadania.

### `POST /api/offers/{offerId}/task`

Tworzy zadanie dla oferty, która jeszcze go nie ma.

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
  "skillIds": ["uuid"],
  "requiredLevels": [
    { "skillId": "uuid", "requiredLevel": 1 }
  ]
}
```

### `GET /api/tasks/{taskId}`

Zwraca wyłącznie dane dostępne przed rozpoczęciem zadania. Szczegóły
zadania nie mogą być ujawniane przez ten endpoint.

### `PUT /api/tasks/{taskId}`

Aktualizuje zadanie należące do pracodawcy. Edycja po opublikowaniu
powinna być zablokowana, jeśli istnieją aplikacje, lub obsłużona przez
wersjonowanie.

### Szablony zadań --- opcjonalnie

-   `GET /api/task-templates` --- lista przygotowanych szablonów.
-   `GET /api/task-templates/{templateId}` --- szczegóły szablonu.
-   Szablon może wypełniać pola zadania i kryteria rubryki. Na start
    szablony mogą być danymi seed, bez osobnego panelu zarządzania.

## 5. Aplikacje i rozpoczęcie zadania

### `POST /api/tasks/{taskId}/applications`

Student aplikuje na zadanie. Backend sprawdza, czy oferta jest otwarta,
limit nie został osiągnięty i student nie aplikował wcześniej.

**Request:** pusty body.

**201**

``` json
{
  "applicationId": "uuid",
  "taskId": "uuid",
  "status": "NotStarted",
  "appliedAt": "2026-12-11T11:30:00Z"
}
```

Jeśli limit został osiągnięty, zwróć `409 Conflict` z kodem
`APPLICATION_LIMIT_REACHED`. Jeśli student już aplikował, zwróć
`409 Conflict` z kodem `ALREADY_APPLIED`.

### `GET /api/applications/me`

Lista aplikacji aktualnego studenta wraz ze statusem, ofertą, terminami
i informacją o ocenie, jeśli jest dostępna.

### `GET /api/applications/{applicationId}`

Szczegóły aplikacji. Dostęp dla właściciela-studenta i pracodawcy
będącego właścicielem oferty. Szczegółowa treść zadania jest zwracana
studentowi dopiero po rozpoczęciu aplikacji.

### `POST /api/applications/{applicationId}/start`

Rozpoczyna zadanie. Dozwolone tylko dla właściciela aplikacji i tylko
raz.

**Request:** pusty body.

**200**

``` json
{
  "applicationId": "uuid",
  "status": "InProgress",
  "startedAt": "2026-12-11T11:35:00Z",
  "endsAt": "2026-12-11T13:35:00Z",
  "detailedDescription": "Pełna treść zadania..."
}
```

`endsAt` oblicza backend jako `StartedAt + TimeLimitMinutes`.
Frontendowy timer służy wyłącznie do prezentacji. Backend nie może
polegać na zegarze przeglądarki.

## 6. Zgłoszenie i pliki

### `POST /api/applications/{applicationId}/submission`

Wysyła finalne zgłoszenie wraz z plikami. Jeden request kończy pracę nad
zadaniem. Endpoint przyjmuje `multipart/form-data`.

Pola formularza: - `description` --- opcjonalny opis zgłoszenia. -
`files` --- jeden lub więcej plików zgodnych z formatami i limitami
zadania.

Backend: 1. Weryfikuje właściciela aplikacji i status `InProgress`. 2.
Sprawdza dozwolone formaty, rzeczywisty typ pliku i rozmiar. 3. Zapisuje
pliki w prywatnym storage. 4. Zapisuje `SubmittedAt` według zegara
serwera. 5. Wylicza `IsLate` na podstawie limitu czasu i terminu
zadania. 6. Zmienia status aplikacji na `SubmittedForReview`. 7. Blokuje
dalszą edycję i dodawanie/usuwanie plików.

Wysłanie po upływie limitu czasu jest dozwolone, ale zgłoszenie
otrzymuje flagę spóźnienia.

**201**

``` json
{
  "submissionId": "uuid",
  "applicationId": "uuid",
  "submittedAt": "2026-12-11T13:42:00Z",
  "isLate": true,
  "status": "SubmittedForReview",
  "attachments": [
    {
      "attachmentId": "uuid",
      "fileName": "analiza.xlsx",
      "fileSizeBytes": 204800
    }
  ]
}
```

### `GET /api/applications/{applicationId}/submission`

Pobiera zgłoszenie. Dostęp dla studenta będącego właścicielem aplikacji
i pracodawcy będącego właścicielem oferty.

### `GET /api/submissions/{submissionId}/attachments/{attachmentId}`

Pobiera plik po sprawdzeniu uprawnień. Nie udostępniaj publicznych,
nieautoryzowanych URL-i do plików.

## 7. Rubryka oceny

### `GET /api/tasks/{taskId}/rubric`

Zwraca kryteria, wagi i poziomy oceny. Student widzi podgląd przed
aplikacją, a pracodawca może zobaczyć pełną konfigurację.

### `PUT /api/tasks/{taskId}/rubric`

Tworzy lub aktualizuje rubrykę przed publikacją zadania.

**Request**

``` json
{
  "criteria": [
    {
      "name": "Poprawność analizy",
      "description": "Ocena poprawności wniosków i obliczeń.",
      "weight": 40,
      "sortOrder": 1,
      "levels": [
        { "levelNumber": 0, "description": "Brak realizacji", "points": 0 },
        { "levelNumber": 1, "description": "Częściowa realizacja", "points": 1 },
        { "levelNumber": 2, "description": "Poprawna realizacja", "points": 2 },
        { "levelNumber": 3, "description": "Bardzo dobra realizacja", "points": 3 }
      ]
    }
  ]
}
```

Suma wag kryteriów musi wynosić 100 (albo backend musi stosować jedną,
jasno określoną normalizację). Po opublikowaniu zadania rubryka nie
powinna być zmieniana, jeśli mogłoby to wpłynąć na aplikacje już
rozpoczęte.

## 8. Ocena zgłoszenia

### `POST /api/submissions/{submissionId}/evaluation`

Pracodawca ocenia zgłoszenie. Tylko właściciel oferty może wystawić
ocenę. Jedna ocena na zgłoszenie.

**Request**

``` json
{
  "criterionEvaluations": [
    {
      "criterionId": "uuid",
      "criterionLevelId": "uuid",
      "comment": "Komentarz do kryterium o długości od 100 do 200 znaków."
    }
  ],
  "feedback": "Ogólna informacja zwrotna dla studenta."
}
```

Wymagania: - Dokładnie jeden wpis dla każdego kryterium zadania. -
`criterionLevelId` musi należeć do wskazanego `criterionId`. - Komentarz
do każdego kryterium jest wymagany i ma 100--200 znaków. - Backend
oblicza wynik procentowy z poziomów i wag. Nie przyjmuj wyniku
procentowego od klienta. - Backend ustawia `IsPassed` porównując wynik z
`Task.PassThreshold`. - Backend ustawia `EvaluatorId` z aktualnego
użytkownika. - Po zapisaniu oceny aplikacja przechodzi do
`ProcessFinished`, a student otrzymuje powiadomienie. - Nie można
wystawić drugiej oceny dla tego samego zgłoszenia.

**201**

``` json
{
  "evaluationId": "uuid",
  "submissionId": "uuid",
  "percentageResult": 82.5,
  "isPassed": true,
  "feedback": "Ogólna informacja zwrotna.",
  "evaluatedAt": "2026-12-12T10:00:00Z"
}
```

### `GET /api/submissions/{submissionId}/evaluation`

Pobiera ocenę i szczegółowy podział na kryteria. Student ma dostęp po
opublikowaniu oceny; pracodawca-właściciel ma dostęp wcześniej.

## 9. Zaproszenie do kolejnego etapu

### `POST /api/applications/{applicationId}/next-stage`

Pracodawca oznacza zaproszenie studenta do kolejnego etapu. Możliwe
również wtedy, gdy `IsPassed` jest `false`.

**Request**

``` json
{
  "invited": true
}
```

**200**

``` json
{
  "applicationId": "uuid",
  "invitedToNextStage": true,
  "updatedAt": "2026-12-12T10:05:00Z"
}
```

To wyłącznie informacja o przejściu do dalszego procesu. Kolejne etapy
rekrutacji odbywają się poza platformą.

## 10. Panel pracodawcy

### `GET /api/employers/me/applications`

Lista aplikacji do ofert aktualnego pracodawcy.

**Query params** - `offerId` --- opcjonalny filtr oferty. - `status` ---
opcjonalny status aplikacji. - `page`, `pageSize`.

Odpowiedź zawiera dane studenta niezbędne do oceny, status aplikacji,
informację o spóźnieniu i link/identyfikator zgłoszenia, jeśli zostało
wysłane. Endpoint nie może zwracać aplikacji należących do innych
pracodawców.

## 11. Kategorie i umiejętności

### `GET /api/categories`

Lista kategorii wraz z podstawowymi informacjami.

### `GET /api/skills`

Lista umiejętności. Obsługuje `categoryId` i `search`.

### `GET /api/students/me/skills`

Zwraca umiejętności studenta z rozróżnieniem na deklarowane i
potwierdzone.

**200**

``` json
{
  "items": [
    {
      "skillId": "uuid",
      "name": "Python",
      "category": "IT",
      "declaredLevel": 1,
      "confirmedLevel": 2,
      "passedTasksCount": 3,
      "averageScore": 78.5
    }
  ]
}
```

Poziom potwierdzony jest wyliczany przez backend z historii ocen. Nie
udostępniaj endpointu, który pozwala studentowi samodzielnie ustawić
`confirmedLevel`.

### `PUT /api/students/me/skills`

Aktualizuje wyłącznie deklarowane umiejętności i poziomy deklarowane.

**Request**

``` json
{
  "items": [
    { "skillId": "uuid", "declaredLevel": 1 }
  ]
}
```

## 12. Powiadomienia

### `GET /api/notifications`

Lista powiadomień aktualnego użytkownika.

### `PUT /api/notifications/{notificationId}/read`

Oznacza własne powiadomienie jako przeczytane.

Powiadomienie powstaje co najmniej po opublikowaniu oceny i po
oznaczeniu zaproszenia do kolejnego etapu.

## 13. Kody błędów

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

  413                     `FILE_TOO_LARGE`              Plik przekracza limit
                                                        rozmiaru

  415                     `UNSUPPORTED_FILE_TYPE`       Niedozwolony format
                                                        pliku
  -----------------------------------------------------------------------------

Przykładowy format błędu:

``` json
{
  "code": "APPLICATION_LIMIT_REACHED",
  "message": "Limit zgłoszeń dla tej oferty został osiągnięty.",
  "details": null
}
```

## 14. Reguły bezpieczeństwa i implementacyjne

1.  Każdy endpoint zasobu sprawdza właściciela lub uprawnienia roli po
    stronie backendu.
2.  Nie zwracaj szczegółowej treści zadania przed
    `POST /api/applications/{id}/start`.
3.  Czas rozpoczęcia, koniec limitu i czas wysłania ustala serwer, nie
    przeglądarka.
4.  Limit aplikacji sprawdzaj w transakcji z odpowiednią ochroną przed
    równoczesnymi zgłoszeniami.
5.  Upload waliduj po stronie serwera: rozmiar, rozszerzenie, MIME type
    oraz zawartość, jeśli to możliwe.
6.  Pliki przechowuj poza publicznym katalogiem aplikacji i udostępniaj
    przez autoryzowany endpoint.
7.  Po wysłaniu zgłoszenia blokuj zmianę opisu i załączników.
8.  Wynik oceny i `IsPassed` oblicza backend na podstawie rubryki.
9.  Zmiana statusów aplikacji powinna następować w kontrolowanych
    operacjach domenowych, a nie przez dowolny `PUT` statusu.
10. Operacje krytyczne (utworzenie aplikacji, wysłanie zgłoszenia,
    ocena) powinny być transakcyjne.
11. Loguj zdarzenia administracyjne i istotne zmiany statusów, nie
    zapisując w logach tokenów ani zawartości prywatnych plików.
12. Nie implementuj automatycznego rankingu kandydatów jako decyzji
    systemu. Ewentualne funkcje AI mogą wspierać człowieka, ale decyzja
    rekrutacyjna pozostaje po stronie pracodawcy.

## 15. Zakres MVP i kolejność implementacji

1.  Uwierzytelnianie Microsoft oraz profile Student/Employer.
2.  Kategorie, umiejętności i filtrowanie ofert.
3.  Tworzenie oferty i jednego przypisanego zadania wraz z rubryką.
4.  Publikacja i przeglądanie ofert.
5.  Aplikowanie, rozpoczęcie zadania i ujawnienie szczegółowej treści.
6.  Wysłanie zgłoszenia z plikami i obsługa spóźnienia.
7.  Panel pracodawcy, ocena rubrykowa i informacja zwrotna.
8.  Powiadomienia i zaproszenie do kolejnego etapu.
9.  Wyliczanie potwierdzonych umiejętności.
