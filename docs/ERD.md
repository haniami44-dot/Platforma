# ERD --- Platforma rekrutacyjna oparta na zadaniach

> Wersja: 1.0\
> Status: propozycja bazowa do implementacji MVP\
> Baza danych: PostgreSQL\
> Źródło wymagań: `UserFlow.md`

## 1. Założenia domenowe

1.  System ma dwa typy profili: Student oraz Employer. Konto użytkownika
    jest wspólne.
2.  Użytkownik może mieć maksymalnie jeden profil studenta albo jeden
    profil pracodawcy.
3.  Jedna oferta (`Offer`) ma dokładnie jedno zadanie (`Task`). Zadanie
    nie może istnieć bez oferty.
4.  Student aplikuje na zadanie należące do oferty. Jedna aplikacja
    studenta na dane zadanie.
5.  Jedna aplikacja może mieć maksymalnie jedno zgłoszenie
    (`Submission`), a jedno zgłoszenie maksymalnie jedną ocenę
    (`Evaluation`).
6.  Zadanie ma kryteria oceny, a każde kryterium ma zdefiniowane poziomy
    (`CriterionLevel`).
7.  Przy ocenie rekruter wybiera dokładnie jeden poziom dla każdego
    kryterium i dodaje wymagany komentarz.
8.  Załączniki są przekazywane w ramach zgłoszenia. Po wysłaniu
    zgłoszenia student nie może go edytować.
9.  Zaproszenie do kolejnego etapu jest niezależne od wyniku zadania ---
    można zaprosić także osobę, która nie osiągnęła progu zaliczenia.
10. Poziom potwierdzonej umiejętności wynika z historii ocenionych
    zadań, a nie z ręcznej edycji przez studenta.
11. Szczegółowa treść zadania jest udostępniana dopiero po rozpoczęciu
    aplikacji. Kontrolę dostępu realizuje backend.
12. Przekroczenie terminu wysłania jest dozwolone. Backend zapisuje
    faktyczny czas wysłania i wylicza, czy zgłoszenie było spóźnione.
13. Logowanie odbywa się przez Microsoft identity provider / Microsoft
    Authenticator. Aplikacja nie przechowuje własnego hasła użytkownika,
    jeśli uwierzytelnianie jest w całości delegowane do Microsoft.

## 2. Diagram ERD

``` mermaid
erDiagram
    USER ||--o| STUDENT : "ma profil"
    USER ||--o| EMPLOYER : "ma profil"
    EMPLOYER ||--o{ OFFER : publikuje
    OFFER ||--|| TASK : zawiera
    CATEGORY ||--o{ SKILL : grupuje
    STUDENT ||--o{ STUDENT_SKILL : deklaruje
    SKILL ||--o{ STUDENT_SKILL : dotyczy
    TASK ||--o{ TASK_SKILL : wymaga
    SKILL ||--o{ TASK_SKILL : dotyczy
    STUDENT ||--o{ APPLICATION : sklada
    TASK ||--o{ APPLICATION : przyjmuje
    APPLICATION ||--o| SUBMISSION : ma
    SUBMISSION ||--o{ ATTACHMENT : zawiera
    TASK ||--o{ RUBRIC_CRITERION : definiuje
    RUBRIC_CRITERION ||--|{ CRITERION_LEVEL : posiada
    SUBMISSION ||--o| EVALUATION : otrzymuje
    EMPLOYER ||--o{ EVALUATION : wystawia
    EVALUATION ||--|{ CRITERION_EVALUATION : sklada_sie_z
    RUBRIC_CRITERION ||--o{ CRITERION_EVALUATION : oceniane
    CRITERION_LEVEL ||--o{ CRITERION_EVALUATION : wybrany_poziom
    USER ||--o{ NOTIFICATION : otrzymuje

    USER {
        uuid UserId PK
        string ExternalSubject UK
        string Email UK
        string FirstName
        string LastName
        datetime CreatedAt
        datetime UpdatedAt
    }
    STUDENT {
        uuid UserId PK,FK
        string University
        string FieldOfStudy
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
        datetime CreatedAt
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
        string ResponseFormat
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
        string Description
    }
    STUDENT_SKILL {
        uuid StudentId PK,FK
        uuid SkillId PK,FK
        int DeclaredLevel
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
        datetime SubmittedAt
        boolean InvitedToNextStage
        datetime NextStageUpdatedAt
    }
    SUBMISSION {
        uuid SubmissionId PK
        uuid ApplicationId FK,UK
        string Description
        datetime SubmittedAt
        boolean IsLate
    }
    ATTACHMENT {
        uuid AttachmentId PK
        uuid SubmissionId FK
        string FileName
        string StorageKey
        string ContentType
        bigint FileSizeBytes
        datetime UploadedAt
    }
    RUBRIC_CRITERION {
        uuid CriterionId PK
        uuid TaskId FK
        string Name
        string Description
        int Weight
        int SortOrder
    }
    CRITERION_LEVEL {
        uuid CriterionLevelId PK
        uuid CriterionId FK
        int LevelNumber
        string Description
        decimal Points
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
        string Comment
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

Wspólne dane konta. `ExternalSubject` przechowuje stabilny identyfikator
użytkownika zwrócony przez dostawcę tożsamości Microsoft. Nie przechowuj
tokenów ani haseł w tej tabeli.

-   `UserId` --- PK, UUID.
-   `ExternalSubject` --- wymagane, unikalne.
-   `Email` --- wymagane, unikalne.
-   `FirstName`, `LastName` --- wymagane.
-   `CreatedAt`, `UpdatedAt` --- znaczniki czasu UTC.

### STUDENT

Profil studenta, klucz główny jest jednocześnie FK do `USER.UserId`.

-   `University`, `FieldOfStudy` --- opcjonalne, jeśli formularz MVP
    dopuszcza nieuzupełnienie.

### EMPLOYER

Profil firmy/rekrutera, klucz główny jest jednocześnie FK do
`USER.UserId`.

-   `IsApproved` --- domyślnie `false`; administrator zatwierdza konto
    pracodawcy przed publikacją ofert.
-   Operacje pracodawcy muszą być ograniczone do jego własnych ofert i
    zgłoszeń.

### OFFER

Oferta pracy, praktyk lub stażu.

-   `EmployerId` --- FK do `EMPLOYER.UserId`.
-   `Status` --- `Draft`, `Open`, `Closed`.
-   `ApplicationLimit` --- opcjonalny dodatni limit liczby aplikacji.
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
-   `ResponseFormat` --- np. `pdf`, `zip`, `jpg`, `py`; dla wielu
    formatów można przechowywać listę w JSONB albo wydzielić tabelę
    `TASK_ALLOWED_FORMAT`.
-   `MaxFileSizeBytes` --- maksymalny rozmiar pojedynczego pliku lub
    zgłoszenia; należy jednoznacznie ustalić zakres limitu w API.
-   `PreliminaryDescription` jest widoczna przed rozpoczęciem.
    `DetailedDescription` backend udostępnia dopiero po rozpoczęciu
    aplikacji.

### CATEGORY i SKILL

`CATEGORY` grupuje umiejętności, a `SKILL` należy do jednej kategorii.

-   `SKILL.Name` jest wymagane.
-   Unikalność: `(CategoryId, Name)`.

### STUDENT_SKILL

Umiejętności zadeklarowane przez studenta. `DeclaredLevel` nie jest
poziomem potwierdzonym przez platformę.

-   PK złożony: `(StudentId, SkillId)`.
-   Poziom deklarowany w ustalonym zakresie, np. 0--3.
-   Poziom potwierdzony należy wyliczać z historii ocenionych zadań. Nie
    pozwalaj studentowi ustawiać go przez `PUT`.

### TASK_SKILL

Umiejętności wymagane lub sprawdzane w zadaniu.

-   PK złożony: `(TaskId, SkillId)`.
-   `RequiredLevel` --- opcjonalny poziom wymagany, np. 0--3.

### APPLICATION

Aplikacja studenta na zadanie.

-   Unikalność: `(StudentId, TaskId)` --- student może aplikować na dane
    zadanie tylko raz.
-   `Status`: `NotStarted`, `InProgress`, `SubmittedForReview`,
    `UnderReview`, `ProcessFinished`.
-   `AppliedAt` --- moment utworzenia aplikacji.
-   `StartedAt` --- ustawiany przez backend przy rozpoczęciu zadania.
-   `SubmittedAt` --- ustawiany przy wysłaniu zgłoszenia.
-   `InvitedToNextStage` --- niezależna informacja o zaproszeniu do
    kolejnego etapu; nie wynika z `IsPassed`.
-   Liczbę aplikacji należy kontrolować transakcyjnie przy tworzeniu
    aplikacji, aby nie przekroczyć limitu przy równoczesnych żądaniach.

### SUBMISSION i ATTACHMENT

Jedno zgłoszenie na aplikację.

-   `Submission.ApplicationId` --- FK i `UNIQUE`.
-   `IsLate` wylicza backend na podstawie `SubmittedAt` oraz
    obowiązującego terminu. Można je przechowywać jako migawkę decyzji z
    chwili wysłania.
-   `StorageKey` wskazuje plik w prywatnym storage, nie publiczny URL.
-   Pliki należy autoryzować przy pobieraniu. Waliduj rozszerzenie, MIME
    type i rozmiar po stronie serwera.
-   Po utworzeniu zgłoszenia nie dopuszczaj aktualizacji ani
    dodawania/usuwania załączników.

### RUBRIC_CRITERION i CRITERION_LEVEL

Każde zadanie ma kryteria oceny. Każde kryterium ma co najmniej jeden
poziom; typowo kilka poziomów uporządkowanych od najniższego do
najwyższego.

-   `Weight` --- dodatnia waga kryterium; suma wag dla zadania powinna
    wynosić 100 albo być normalizowana przez backend.
-   Unikalność poziomu: `(CriterionId, LevelNumber)`.
-   `Points` --- punkty przypisane do poziomu.
-   Kryteria i poziomy po opublikowaniu zadania powinny być niezmienne,
    jeśli istnieją już aplikacje. Ewentualne zmiany wymagają
    wersjonowania albo blokady edycji.

### EVALUATION i CRITERION_EVALUATION

Jedna ocena na zgłoszenie.

-   `Evaluation.SubmissionId` --- FK i `UNIQUE`.
-   `EvaluatorId` --- FK do `USER.UserId`; backend sprawdza, czy
    użytkownik jest pracodawcą właściciela oferty.
-   `PercentageResult` --- wynik 0--100.
-   `IsPassed` --- wynik porównania z `Task.PassThreshold`.
-   `CriterionEvaluation` --- jeden wybór poziomu i wymagany komentarz
    dla każdego kryterium.
-   Unikalność: `(EvaluationId, CriterionId)`.
-   `CriterionLevelId` musi wskazywać poziom należący do tego samego
    kryterium, które wskazuje `CriterionId`.
-   Wymuś komplet ocen: dla każdego kryterium zadania musi istnieć
    dokładnie jeden wpis `CriterionEvaluation`.
-   Długość komentarza do kryterium: 100--200 znaków, zgodnie z
    wymaganiami procesu. Walidacja po stronie backendu.

### NOTIFICATION

Powiadomienia in-app, np. o wystawieniu oceny i zaproszeniu do kolejnego
etapu.

-   `Type` --- np. `EvaluationPublished`, `NextStageInvitation`.
-   `ReadAt` --- `NULL`, dopóki użytkownik nie odczyta powiadomienia.

## 4. Reguły integralności i indeksy

Wymagane ograniczenia:

-   `UNIQUE(USER.ExternalSubject)`, `UNIQUE(USER.Email)`.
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

Wartości procentowe i punkty powinny mieć ograniczenia `CHECK` (np.
0--100). Wszystkie daty przechowuj w UTC (`timestamptz` w PostgreSQL).

## 5. Statusy i wyliczenia

  -----------------------------------------------------------------------
  Obszar                              Wartości
  ----------------------------------- -----------------------------------
  Offer.Status                        `Draft`, `Open`, `Closed`

  Application.Status                  `NotStarted`, `InProgress`,
                                      `SubmittedForReview`,
                                      `UnderReview`, `ProcessFinished`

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
