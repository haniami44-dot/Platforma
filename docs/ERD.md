# ERD --- Platforma rekrutacyjna oparta na zadaniach

> Wersja: 1.1\
> Status: propozycja bazowa do implementacji MVP (uwzględnia decyzje MVP
> frontend/backend, zob. sekcja "Zmiany w 1.1")\
> Baza danych: PostgreSQL\
> Źródło wymagań: `UserFlow.md`

## 1. Założenia domenowe

1.  System ma dwa typy profili: Student oraz Employer. Konto użytkownika
    jest wspólne.
2.  Użytkownik może mieć maksymalnie jeden profil studenta albo jeden
    profil pracodawcy. Konto `USER` tworzy backend po potwierdzeniu
    pierwszego logowania. Rolę
    użytkownika wyznacza pierwszy utworzony profil (Student albo
    Employer); do tego czasu użytkownik nie ma typu profilu.
3.  Jedna oferta (`Offer`) ma dokładnie jedno zadanie (`Task`). Zadanie
    nie może istnieć bez oferty.
4.  Student aplikuje na zadanie należące do oferty. Jedna aplikacja
    studenta na dane zadanie.
5.  Jedna aplikacja może mieć maksymalnie jedno zgłoszenie
    (`Submission`), a jedno zgłoszenie maksymalnie jedną ocenę
    (`Evaluation`).
6.  Zadanie ma kryteria oceny, a każde kryterium ma dokładnie 4 poziomy
    (`CriterionLevel`, `LevelNumber` 0--3).
7.  Przy ocenie rekruter wybiera dokładnie jeden poziom dla każdego
    kryterium. Komentarz do kryterium oraz ogólny feedback są
    opcjonalne i nie mają minimalnej długości (zob. limity maksymalne w
    sekcji EVALUATION).
8.  Zgłoszenie zawiera co najmniej jedno z: plik (maks. 3 pliki, każdy
    do 10 MB), link, odpowiedź tekstowa. Po wysłaniu zgłoszenia student
    nie może go edytować.
9.  Zaproszenie do kolejnego etapu jest niezależne od wyniku zadania ---
    można zaprosić także osobę, która nie osiągnęła progu zaliczenia.
10. Poziom potwierdzonej umiejętności wynika z historii ocenionych
    zadań, a nie z ręcznej edycji przez studenta.
11. Szczegółowa treść zadania jest udostępniana dopiero po rozpoczęciu
    aplikacji. Kontrolę dostępu realizuje backend.
12. Przekroczenie terminu wysłania jest dozwolone. Backend zapisuje
    faktyczny czas wysłania i wylicza, czy zgłoszenie było spóźnione.
13. Logowanie odbywa się przez Google, Microsoft lub jednorazowy link
    e-mail. Aplikacja przechowuje powiązania dostawców i sesje w PostgreSQL.
14. Moderacja zadań jest poza MVP. Nowe profile pracodawców są
    automatycznie zatwierdzane przy utworzeniu (`Employer.IsApproved`).
15. Limit zgłoszeń (`ApplicationLimit`) należy do oferty, nie do
    zadania.
16. Powiadomienia w interfejsie oraz profil kompetencji (umiejętności
    potwierdzone) są poza zakresem pierwszego przepływu; tabele
    pozostają w modelu.

## 2. Diagram ERD

``` mermaid
erDiagram
    USER ||--o{ EXTERNAL_LOGIN : "ma powiązanie"
    USER ||--o{ LOGIN_SESSION : "ma sesję"
    USER o|--o{ EMAIL_LOGIN_LINK : "ma link"
    USER ||--o| STUDENT : "ma profil"
    USER ||--o| EMPLOYER : "ma profil"
    EMPLOYER ||--o| EMPLOYER_LOGO : "ma logo"
    EMPLOYER ||--o{ OFFER : publikuje
    OFFER ||--|| TASK : zawiera
    CATEGORY ||--o{ SKILL : grupuje
    STUDENT ||--o{ STUDENT_SKILL : deklaruje
    SKILL ||--o{ STUDENT_SKILL : dotyczy
    APPLICATION ||--o{ STUDENT_SKILL_EVIDENCE : potwierdza
    SKILL ||--o{ STUDENT_SKILL_EVIDENCE : mierzy
    TASK ||--o{ TASK_SKILL : wymaga
    SKILL ||--o{ TASK_SKILL : dotyczy
    STUDENT ||--o{ APPLICATION : sklada
    TASK ||--o{ APPLICATION : przyjmuje
    APPLICATION ||--o| SUBMISSION : ma
    SUBMISSION ||--o{ ATTACHMENT : zawiera
    TASK ||--o{ RUBRIC_CRITERION : definiuje
    ATTACHMENT ||--|| ATTACHMENT_CONTENT : przechowuje
    RUBRIC_CRITERION ||--|{ CRITERION_LEVEL : posiada
    SUBMISSION ||--o| EVALUATION : otrzymuje
    EMPLOYER ||--o{ EVALUATION : wystawia
    EVALUATION ||--|{ CRITERION_EVALUATION : sklada_sie_z
    RUBRIC_CRITERION ||--o{ CRITERION_EVALUATION : oceniane
    CRITERION_LEVEL ||--o{ CRITERION_EVALUATION : wybrany_poziom
    USER ||--o{ NOTIFICATION : otrzymuje

    USER {
        uuid UserId PK
        string Email UK
        datetime EmailVerifiedAt
        string FirstName
        string LastName
        datetime CreatedAt
        datetime UpdatedAt
        uuid DemoWorkspaceId "null dla zwykłego konta; wspólny dla jednej kopii demo"
    }
    EXTERNAL_LOGIN {
        string Provider PK
        string Issuer PK
        string Subject PK
        uuid UserId FK
    }
    LOGIN_SESSION {
        string TokenHash PK
        uuid UserId FK
        datetime ExpiresAt
    }
    EMAIL_LOGIN_LINK {
        string TokenHash PK
        string BrowserHash
        string Email
        uuid UserId FK
        datetime CreatedAt
        datetime ExpiresAt
        datetime UsedAt
    }
    STUDENT {
        uuid UserId PK,FK
        string University
        string FieldOfStudy
        datetime TermsAcceptedAt
        datetime CreatedAt
        datetime UpdatedAt
    }
    EMPLOYER {
        uuid UserId PK,FK
        string CompanyName
        string CompanyDescription
        string Industry
        string RecruiterFirstName
        string RecruiterLastName
        boolean IsApproved
        boolean IsDemo "true: oferty poza publicznym katalogiem"
        datetime CreatedAt
        datetime UpdatedAt
    }
    EMPLOYER_LOGO {
        uuid EmployerId PK,FK
        string ContentType
        bytea Bytes
        datetime UpdatedAt
    }
    OFFER {
        uuid OfferId PK
        uuid EmployerId FK
        string Title
        string Description
        string Position
        string City
        string WorkMode
        string WorkDimension
        string Status
        int ApplicationLimit
        uuid CategoryId FK
        datetime CreatedAt
        datetime UpdatedAt
    }
    TASK {
        uuid TaskId PK
        uuid OfferId FK,UK
        string Title
        string PreliminaryDescription
        text DetailedDescription
        int PassThreshold
        int TimeLimitMinutes
        datetime Deadline
        jsonb ResponseFormat
        bigint MaxFileSizeBytes
        datetime CreatedAt
        datetime UpdatedAt
    }
    CATEGORY {
        uuid CategoryId PK
        string Name UK
        string Description
    }
    SKILL {
        uuid SkillId PK
        uuid CategoryId FK
        string Name
        bool IsSelectable
    }
    STUDENT_SKILL {
        uuid StudentId PK,FK
        uuid SkillId PK,FK
        int DeclaredLevel
        datetime CreatedAt
    }
    STUDENT_SKILL_EVIDENCE {
        uuid ApplicationId PK,FK
        uuid SkillId PK,FK
        uuid StudentId FK
        uuid TaskId FK
        decimal Score
        datetime CreatedAt
    }
    TASK_SKILL {
        uuid TaskId PK,FK
        uuid SkillId PK,FK
        int RequiredLevel
    }
    APPLICATION {
        uuid ApplicationId PK
        uuid StudentId FK
        uuid TaskId FK
        string Status
        datetime AppliedAt
        datetime StartedAt
        datetime EndsAt
        datetime SubmittedAt
        boolean InvitedToNextStage
        datetime NextStageUpdatedAt
    }
    SUBMISSION {
        uuid SubmissionId PK
        uuid ApplicationId FK,UK
        text Description
        string Link
        datetime SubmittedAt
        boolean IsLate
    }
    ATTACHMENT {
        uuid AttachmentId PK
        uuid SubmissionId FK
        string FileName
        string ContentType
        bigint FileSizeBytes
        datetime UploadedAt
    }
    ATTACHMENT_CONTENT {
        uuid AttachmentId PK,FK
        bytea Bytes
    }
    RUBRIC_CRITERION {
        uuid CriterionId PK
        uuid TaskId FK
        string Name
        string Description
        int Weight
        int SortOrder
        uuid SkillId FK "nullable"
    }
    CRITERION_LEVEL {
        uuid CriterionLevelId PK
        uuid CriterionId FK
        int LevelNumber
        string Description
    }
    EVALUATION {
        uuid EvaluationId PK
        uuid SubmissionId FK,UK
        uuid EvaluatorId FK
        decimal PercentageResult
        boolean IsPassed
        text Feedback
        datetime EvaluatedAt
    }
    CRITERION_EVALUATION {
        uuid CriterionEvaluationId PK
        uuid EvaluationId FK
        uuid CriterionId FK
        uuid CriterionLevelId FK
        string Comment "opcjonalny"
    }
    NOTIFICATION {
        uuid NotificationId PK
        uuid UserId FK
        string Type
        string Message
        datetime CreatedAt
        datetime ReadAt
    }
```

## 3. Tabele i ograniczenia

### USER

Wspólne dane konta. Identyfikatory Google i Microsoft są przechowywane
w `EXTERNAL_LOGIN`. W tabelach sesji i jednorazowych linków
przechowujemy skróty kluczy.

-   `UserId` --- PK, UUID.
-   `Email` --- wymagane, unikalne. `EmailVerifiedAt` ustawia potwierdzenie linku.
-   `FirstName`, `LastName` --- wymagane.
-   `CreatedAt`, `UpdatedAt` --- znaczniki czasu UTC.

### STUDENT

Profil studenta, klucz główny jest jednocześnie FK do `USER.UserId`.

-   `University`, `FieldOfStudy` --- opcjonalne, jeśli formularz MVP
    dopuszcza nieuzupełnienie.
-   `TermsAcceptedAt` --- moment akceptacji warunków i zgód, ustawiany
    przez backend, gdy klient prześle `termsAccepted: true`. Profil
    studenta jest kompletny (`profileCompleted`), gdy istnieje i ma
    ustawione `TermsAcceptedAt`.
-   Imię i nazwisko studenta są przechowywane w `USER`
    (`FirstName`, `LastName`); `PUT /api/students/me` może je
    zaktualizować.

### EMPLOYER

Profil firmy/rekrutera, klucz główny jest jednocześnie FK do
`USER.UserId`.

-   `IsApproved` --- `true` przy utworzeniu profilu przez API. Obecne
    profile zachowują swój status. Zatwierdzenie jest wymagane przed
    publikacją ofert.
-   Operacje pracodawcy muszą być ograniczone do jego własnych ofert i
    zgłoszeń.

### OFFER

Oferta pracy, praktyk lub stażu.

-   `EmployerId` --- FK do `EMPLOYER.UserId`.
-   `Status` --- `Draft`, `Open`, `Closed`.
-   `ApplicationLimit` --- opcjonalny dodatni limit liczby aplikacji;
    należy do oferty (nie do zadania).
-   `WorkMode` --- np. `Remote`, `Hybrid`, `OnSite`.
-   `WorkDimension` --- np. `FullTime`, `PartTime`, `Internship`.
-   `CategoryId` --- opcjonalny FK do kategorii.
-   Osiągnięcie limitu aplikacji jest warunkiem wyliczanym na podstawie
    liczby aplikacji i limitu; nie musi być osobnym statusem oferty.

### TASK

Jedno zadanie przypisane do jednej oferty.

-   `OfferId` --- FK i jednocześnie `UNIQUE`, co wymusza relację 1:1.
-   `PassThreshold` --- próg zaliczenia w procentach, zakres 0--100.
-   `TimeLimitMinutes` --- dodatnia liczba minut.
-   `Deadline` --- termin końcowy zadania, jeśli został ustawiony.
-   `ResponseFormat` --- lista (JSONB) dozwolonych formatów plików,
    podzbiór: `pdf`, `docx`, `xlsx`, `pptx`, `png`, `jpg`, `zip`,
    `txt`. Jest to lista formatów dla plików; link i odpowiedź tekstowa
    są zawsze dozwolone jako dodatkowa forma odpowiedzi.
-   `MaxFileSizeBytes` --- limit rozmiaru **pojedynczego pliku**;
    domyślnie 10485760 (10 MB). Maksymalna liczba plików w zgłoszeniu
    jest stała dla platformy: 3.
-   `PreliminaryDescription` jest widoczna przed rozpoczęciem.
    `DetailedDescription` backend udostępnia dopiero po rozpoczęciu
    aplikacji.
-   `GraderNote` to klucz oceny widoczny tylko dla właściciela zadania.
-   `TASK_MATERIAL` i `TASK_MATERIAL_CONTENT` to pliki wejściowe
    pracodawcy. Kandydat pobiera je po rozpoczęciu zadania. Pliki
    rozwiązania zostają w `ATTACHMENT`.
-   `TASK_TEMPLATE` to katalog startowy. Użycie szablonu kopiuje treść
    do `TASK`, rubryki i materiałów. Szablon nie jest osobnym zadaniem.

### CATEGORY i SKILL

`CATEGORY` grupuje umiejętności, a `SKILL` należy do jednej kategorii.

-   `SKILL.Name` jest wymagane.
-   Unikalność: `(CategoryId, Name)`.
-   `IsSelectable = false` wycofuje umiejętność z wyboru przy nowych zadaniach. Wiersz i dotychczasowe powiązania zostają.

### STUDENT_SKILL

Umiejętności zadeklarowane przez studenta. `DeclaredLevel` nie jest
poziomem potwierdzonym przez platformę.

-   PK złożony: `(StudentId, SkillId)`.
-   Poziom deklarowany w ustalonym zakresie 0--3.
-   Deklaracja nie jest wynikiem z ocen. Wynik skilla jest w
    `STUDENT_SKILL_EVIDENCE`: jedna obserwacja na parę aplikacja + skill,
    średnia kryteriów bez wag. Student nie ustawia jej przez `PUT`.
-   Tabela i endpointy pozostają w modelu, ale ekran umiejętności i
    profil kompetencji są poza pierwszym przepływem frontendu.

### TASK_SKILL

Umiejętności wymagane lub sprawdzane w zadaniu.

-   PK złożony: `(TaskId, SkillId)`.
-   `RequiredLevel` --- opcjonalny poziom wymagany, np. 0--3.

### APPLICATION

Aplikacja studenta na zadanie.

-   Unikalność: `(StudentId, TaskId)` --- student może aplikować na dane
    zadanie tylko raz.
-   `Status`: `NotStarted`, `InProgress`, `SubmittedForReview`,
    `ProcessFinished`. Status `UnderReview` został usunięty z MVP
    (ocena przenosi aplikację bezpośrednio z `SubmittedForReview` do
    `ProcessFinished`). Zakładka pracodawcy „Do oceny” odpowiada
    statusowi `SubmittedForReview`.
-   `AppliedAt` --- moment utworzenia aplikacji.
-   `StartedAt` --- ustawiany przez backend przy rozpoczęciu zadania.
-   `EndsAt` --- koniec limitu czasu, ustawiany przez backend przy
    rozpoczęciu zadania; `NULL` przed startem. Jeśli ustawiono termin oddania
    `Task.Deadline`, po jego nadejściu zadanie nie może zostać rozpoczęte.
    `EndsAt` to wcześniejsza z dat: `StartedAt + TimeLimitMinutes` i
    `Task.Deadline`. Przy braku terminu obowiązuje sam limit czasu.
-   `SubmittedAt` --- ustawiany przy wysłaniu zgłoszenia.
-   `InvitedToNextStage` --- niezależna informacja o zaproszeniu do
    kolejnego etapu; nie wynika z `IsPassed`.
-   Liczbę aplikacji należy kontrolować transakcyjnie przy tworzeniu
    aplikacji, aby nie przekroczyć limitu przy równoczesnych żądaniach.

### SUBMISSION i ATTACHMENT

Jedno zgłoszenie na aplikację.

-   `Submission.ApplicationId` --- FK i `UNIQUE`.
-   `Description` --- opcjonalna odpowiedź tekstowa.
-   `Link` --- opcjonalny adres URL (http/https).
-   Zgłoszenie musi zawierać co najmniej jedno z: załącznik, `Link`,
    `Description`.
-   Maksymalnie 3 załączniki na zgłoszenie, każdy do
    `Task.MaxFileSizeBytes` (domyślnie 10 MB).
-   `IsLate` wylicza backend na podstawie `SubmittedAt` i
    `Application.EndsAt`. Zapisuje tę flagę w chwili wysłania zgłoszenia.
-   Bajty pliku są w prywatnej tabeli `ATTACHMENT_CONTENT`, powiązanej po `AttachmentId`.
-   Pliki należy autoryzować przy pobieraniu. Waliduj rozszerzenie, MIME
    type i rozmiar po stronie serwera; dozwolone rozszerzenia to
    przecięcie `Task.ResponseFormat` z listą: `pdf`, `docx`, `xlsx`,
    `pptx`, `png`, `jpg`, `zip`, `txt`.
-   Po utworzeniu zgłoszenia nie dopuszczaj aktualizacji ani
    dodawania/usuwania załączników.

### RUBRIC_CRITERION i CRITERION_LEVEL

Każde zadanie ma kryteria oceny. Każde kryterium ma **dokładnie 4
poziomy** o numerach 0, 1, 2, 3 (0 = najniższy, 3 = najwyższy).

-   `Weight` --- dodatnia waga kryterium; suma wag dla zadania musi
    wynosić 100.
-   Unikalność poziomu: `(CriterionId, LevelNumber)`;
    `LevelNumber` w zakresie 0--3.
-   Tabela nie przechowuje punktów poziomu. Udział poziomu w wyniku
    wynika ze wzoru: `LevelNumber / 3` (poziom 0 = 0%, 1 = 33,33%,
    2 = 66,67%, 3 = 100%).
-   Kryteria i poziomy po opublikowaniu zadania powinny być niezmienne,
    jeśli istnieją już aplikacje. Ewentualne zmiany wymagają
    wersjonowania albo blokady edycji.
-   `SkillId` jest opcjonalne. Gdy jest ustawione, wskazuje skill z
    listy tego zadania. Kilka kryteriów może wskazywać ten sam skill.
    Przed publikacją każdy wymagany skill zadania musi być na co
    najmniej jednym kryterium. Kryterium bez skillu liczy się tylko do
    wyniku ogólnego.
-   `EMPLOYER_LOGO` trzyma jeden plik logo na firmę (PNG, JPG albo
    WebP, najwyżej 1 MB). Usunięcie profilu firmy usuwa logo.

### EVALUATION i CRITERION_EVALUATION

Jedna ocena na zgłoszenie.

-   `Evaluation.SubmissionId` --- FK i `UNIQUE`.
-   `EvaluatorId` --- FK do `USER.UserId`; backend sprawdza, czy
    użytkownik jest pracodawcą właściciela oferty.
-   `PercentageResult` --- wynik 0--100, liczony przez backend:
    `suma( Weight_i * LevelNumber_i / 3 )` (wagi sumują się do 100),
    zaokrąglony do 2 miejsc po przecinku.
-   `IsPassed` --- `PercentageResult >= Task.PassThreshold`.
-   `Feedback` --- ogólna informacja zwrotna; **opcjonalna**, bez
    minimalnej długości (limit maksymalny ustala backend, propozycja:
    2000 znaków).
-   `CriterionEvaluation` --- jeden wybór poziomu dla każdego kryterium
    oraz **opcjonalny** komentarz (bez minimalnej długości).
-   Unikalność: `(EvaluationId, CriterionId)`.
-   `CriterionLevelId` musi wskazywać poziom należący do tego samego
    kryterium, które wskazuje `CriterionId`.
-   Wymuś komplet ocen: dla każdego kryterium zadania musi istnieć
    dokładnie jeden wpis `CriterionEvaluation`.
-   Długość komentarza do kryterium: maksymalnie 200 znaków, brak
    minimum (komentarz może być pusty). Walidacja po stronie backendu.

### NOTIFICATION

Powiadomienia in-app, np. o wystawieniu oceny i zaproszeniu do kolejnego
etapu.

-   `Type` --- np. `EvaluationPublished`, `NextStageInvitation`.
-   `ReadAt` --- `NULL`, dopóki użytkownik nie odczyta powiadomienia.

## 4. Reguły integralności i indeksy

Wymagane ograniczenia:

-   `UNIQUE(USER.Email)`, `UNIQUE(EXTERNAL_LOGIN.UserId, EXTERNAL_LOGIN.Provider)`.
-   `UNIQUE(TASK.OfferId)`.
-   `UNIQUE(APPLICATION.StudentId, APPLICATION.TaskId)`.
-   `UNIQUE(SUBMISSION.ApplicationId)`.
-   `UNIQUE(EVALUATION.SubmissionId)`.
-   `UNIQUE(CRITERION_LEVEL.CriterionId, CRITERION_LEVEL.LevelNumber)`.
-   `UNIQUE(CRITERION_EVALUATION.EvaluationId, CRITERION_EVALUATION.CriterionId)`.
-   `UNIQUE(STUDENT_SKILL.StudentId, STUDENT_SKILL.SkillId)`.
-   `UNIQUE(TASK_SKILL.TaskId, TASK_SKILL.SkillId)`.

Zalecane indeksy:

-   `OFFER(Status, City, WorkMode, WorkDimension)`.
-   `OFFER(EmployerId, CreatedAt)`.
-   `APPLICATION(StudentId, AppliedAt)`.
-   `APPLICATION(TaskId, Status)`.
-   `SUBMISSION(SubmittedAt)`.
-   `NOTIFICATION(UserId, ReadAt, CreatedAt)`.
-   `SKILL(CategoryId, Name)`.

Wartości procentowe powinny mieć ograniczenia `CHECK` (np. 0--100), a
`CRITERION_LEVEL.LevelNumber` ograniczenie `CHECK (0..3)`. Wszystkie daty przechowuj w UTC (`timestamptz` w PostgreSQL).

## 5. Statusy i wyliczenia

  -----------------------------------------------------------------------
  Obszar                              Wartości
  ----------------------------------- -----------------------------------
  Offer.Status                        `Draft`, `Open`, `Closed`

  Application.Status                  `NotStarted`, `InProgress`,
                                      `SubmittedForReview`,
                                      `ProcessFinished`

  WorkMode                            `Remote`, `Hybrid`, `OnSite`

  WorkDimension                       `FullTime`, `PartTime`,
                                      `Internship`

  Notification.Type                   `EvaluationPublished`,
                                      `NextStageInvitation`
  -----------------------------------------------------------------------

`InvitedToNextStage` jest niezależne od statusu aplikacji i wyniku
oceny. Dalsze etapy rekrutacji odbywają się poza platformą.

## 6. Umiejętności potwierdzone

Proponowana reguła produktu:

-   `PROG_ZALICZENIA` --- próg zadania ustawiany przez pracodawcę,
    domyślnie 60%.
-   `PROG_POZIOMU` --- stały próg platformy, domyślnie 70%.
-   Poziom potwierdzony 0--3 odpowiada najwyższemu poziomowi trudności
    zadania związanego z daną umiejętnością, które student zaliczył i
    uzyskał co najmniej `PROG_POZIOMU`.
-   Wynik profilu obliczaj z pełnej historii ocen. Nie zwiększaj poziomu
    mechanicznie po każdej ocenie.
-   W profilu można pokazać poziom, liczbę zaliczonych zadań i średni
    wynik.
-   Dla wydajności można później dodać tabelę/projekcję cache, ale
    źródłem prawdy pozostaje historia zadań i ocen.

## 7. Poza zakresem MVP

-   Zarządzanie dalszymi etapami rekrutacji.
-   Obrona zadania na żywo.
-   Rozbudowany panel administracyjny szablonów; szablony można na start
    zasilić danymi seed.
-   Automatyczne podejmowanie decyzji rekrutacyjnych przez AI.
-   Publiczne udostępnianie plików zgłoszeń.
-   Moderacja zadań przed publikacją.
-   Powiadomienia w interfejsie i profil kompetencji (tabele
    `NOTIFICATION`, `STUDENT_SKILL` pozostają w modelu).
-   Wersjonowanie rubryki (po publikacji rubryka jest zablokowana).

## 8. Zmiany w 1.1

-   Konto `USER` powstaje przy pierwszym `GET /api/users/me`; rolę
    wyznacza pierwszy profil.
-   `STUDENT.TermsAcceptedAt` (zgody).
-   `APPLICATION.EndsAt`; usunięty status `UnderReview`.
-   `SUBMISSION.Link`, `Description` jako odpowiedź tekstowa; max 3
    załączniki po 10 MB; lista dozwolonych formatów.
-   `TASK.ResponseFormat` jako JSONB; `MaxFileSizeBytes` dotyczy jednego
    pliku.
-   `CRITERION_LEVEL`: dokładnie 4 poziomy 0--3, usunięte `Points`;
    wzór wyniku w sekcji EVALUATION.
-   Komentarz do kryterium i ogólny feedback opcjonalne (bez minimum).
-   Moderacja, powiadomienia w UI i profil kompetencji poza pierwszym
    przepływem.
