USER FLOW – Platforma rekrutacyjna

1. Cel aplikacji

Aplikacja jest platformą rekrutacyjną łączącą studentów z pracodawcami. Proces rekrutacji opiera się na wykonywaniu praktycznych zadań przez studentów i ocenie ich przez pracodawców.

W aplikacji występują dwie główne role:

Student

Pracodawca / Rekruter

Każda rola ma osobny panel i zestaw dostępnych funkcjonalności.

Główny proces biznesowy:

Pracodawca tworzy ofertę pracy.

Pracodawca tworzy zadanie rekrutacyjne i przypisuje je do oferty.

Student przegląda oferty i zadania.

Student zgłasza się do wybranego zadania.

Student wykonuje zadanie i przesyła rozwiązanie.

Pracodawca ocenia rozwiązanie według rubryki.

Student otrzymuje feedback i informację o wyniku.

W przypadku pozytywnej oceny pracodawca może zaprosić studenta do kolejnego etapu rekrutacji.

Proces zostaje zakończony albo student przechodzi do kolejnego etapu.

2. Strona główna i wybór roli

Po wejściu na stronę główną użytkownik wybiera, w jakiej roli chce korzystać z aplikacji:

Student

Pracodawca / Rekruter

W zależności od wyboru użytkownik zostaje przekierowany do odpowiedniej części aplikacji.

2.1. Wybór roli: Student

Student przechodzi do strony głównej przeznaczonej dla studentów.

Dostępne są trzy główne obszary:

Wyszukiwarka ofert i zadań.

Przeglądanie ofert i zadań. (filtry: lokalizacja, wymiar pracy, tryb pracy, dziedzina i skille przypisane do dziedziny)

Profil studenta.

Wyszukiwarka ofert i zadań

Student może wyszukiwać interesujące go oferty i zadania.

Po wybraniu konkretnego zadania przechodzi do widoku szczegółowego zadania.

Przeglądanie ofert i zadań

Student przegląda dostępne oferty pracy i przypisane do nich zadania.

Po wybraniu zadania przechodzi do jego szczegółów.

Profil studenta

Student może przejść do swojego profilu.

Profil służy do prezentowania podstawowych informacji o studencie i jego kompetencjach.

2.2. Wybór roli: Pracodawca / Rekruter

Pracodawca przechodzi do strony logowania lub rejestracji.

Po poprawnym uwierzytelnieniu zostaje przekierowany do panelu firmy.

3. Rejestracja i logowanie

Rejestracja i logowanie są dostępne dla użytkowników, którzy chcą wykonać zadanie lub korzystać z funkcjonalności pracodawcy.

3.1. Rejestracja

Użytkownik wybiera opcję rejestracji.

System wyświetla formularz rejestracyjny.

Użytkownik wprowadza wymagane dane.

System sprawdza poprawność wprowadzonych danych.

Jeżeli dane są niepoprawne:

Użytkownik otrzymuje informację o błędach.

Może poprawić dane.

Ponownie przesyła formularz.

Jeżeli dane są poprawne:

System potwierdza rejestrację.

Użytkownik przechodzi do logowania.

3.2. Logowanie

Użytkownik wybiera opcję logowania.

Wprowadza dane logowania lub korzysta z dostępnego mechanizmu uwierzytelniania.

System weryfikuje dane.

Jeżeli dane są poprawne:

Student zostaje przekierowany do odpowiedniej części aplikacji.

Pracodawca zostaje przekierowany do panelu firmy.

Jeżeli dane są niepoprawne:

System informuje o błędzie.

Użytkownik może spróbować ponownie.

Użytkownik może przejść do resetowania hasła.

3.3. Resetowanie hasła

Użytkownik wybiera opcję resetowania hasła.

System prosi o podanie adresu e-mail.

System sprawdza, czy adres e-mail znajduje się w bazie.

Jeżeli adres e-mail nie istnieje:

Użytkownik zostaje poproszony o ponowne wprowadzenie adresu.

Może ponowić próbę.

Jeżeli adres e-mail istnieje:

System wysyła wiadomość z linkiem do resetowania hasła.

Użytkownik otwiera link.

Wprowadza nowe hasło.

Potwierdza zmianę hasła.

Po poprawnej zmianie hasła użytkownik może się zalogować.

4. User flow studenta

4.1. Wejście do aplikacji

Student wchodzi na stronę główną.

Wybiera rolę studenta.

Przechodzi do strony głównej studenta.

Może wyszukiwać oferty, przeglądać zadania lub wejść na swój profil.

4.2. Wybór zadania

Student otwiera wyszukiwarkę lub listę ofert i zadań. (filtry: lokalizacja, wymiar pracy, tryb pracy, dziedzina i skille przypisane do dziedziny)

Wybiera interesujące go zadanie.

System wyświetla szczegółowy widok zadania.

Student zapoznaje się z opisem i warunkami wykonania.

System wyświetla pytanie, czy student chce wykonać zadanie.

przy ofercie z osiągniętym limitem zgłoszeń przycisk zgłoszenia jest nieaktywny z komunikatem "limit zgłoszeń osiągnięty".

Jeżeli student nie chce wykonać zadania:

Może wrócić do listy ofert i zadań.

Może wybrać inne zadanie.

Jeżeli student chce wykonać zadanie:

System sprawdza, czy użytkownik jest zalogowany.

4.3. Logowanie lub rejestracja przed wykonaniem zadania

Jeżeli student nie jest zalogowany:

System przekierowuje go do logowania lub rejestracji.

Po poprawnym zalogowaniu wraca do procesu wybranego zadania.

Jeżeli student jest już zalogowany:

Przechodzi do dalszego procesu.

Następnie system sprawdza, czy student wcześniej się rejestrował i czy ma uzupełniony podstawowy profil.

Jeżeli profil nie został wcześniej uzupełniony:

Student przechodzi do formularza uzupełniania podstawowych danych.

Wprowadza wymagane informacje.

Akceptuje warunki i zgody.

Przechodzi do zadania.

Jeżeli profil jest już uzupełniony:

Student może przejść bezpośrednio do zadania.

4.4. Rozpoczęcie i wykonywanie zadania

Student przechodzi do widoku zadania.

Rozpoczyna realizację zadania.

System rozpoczyna odmierzanie dostępnego czasu.

Student wykonuje zadanie.

Student przesyła gotowe rozwiązanie.

Ważne:

Limit czasu wynika z konfiguracji zadania.

Czas powinien być kontrolowany przez backend, a nie wyłącznie przez frontend.

Student powinien widzieć informację o pozostałym czasie.

przed startem student widzi oczekiwany format odpowiedzi (np. jpg, .py, zip), a pełna treść zadania pojawia się dopiero po kliknięciu "Rozpocznij" i uruchomieniu timera

4.5. Przesłanie rozwiązania

Po przesłaniu rozwiązania system sprawdza, czy student zdążył przesłać je w wyznaczonym czasie.

Jeżeli student przesłał rozwiązanie w terminie:

System potwierdza przesłanie rozwiązania na czas.

Zgłoszenie otrzymuje odpowiedni status.

Rozwiązanie trafia do pracodawcy do oceny.

Jeżeli student nie zdążył przesłać rozwiązania w terminie:

System wyświetla informację o przekroczeniu czasu.

Student otrzymuje potwierdzenie wysłania rozwiązania po terminie.

Rozwiązanie trafia do dalszego procesu zgodnie z przyjętymi zasadami.

dodaj walidację formatu i rozmiaru pliku z czytelnym komunikatem błędu oraz ostrzeżeniem o limicie rozmiaru. Wersję roboczą usuń (decyzja: brak edycji po wysłaniu, a w kontrakcie nie ma endpointu).

Rozwiązanie może zostać przekazane do oceny również w przypadku przekroczenia czasu.

4.6. Ocena rozwiązania

Pracodawca ocenia rozwiązanie według rubryki.

System zapisuje wynik i feedback.

Status zgłoszenia zostaje zaktualizowany.

Student otrzymuje informację o zakończeniu oceny.

Student może sprawdzić wynik i feedback.

4.7. Aktualizacja profilu kompetencji

Po otrzymaniu oceny system sprawdza, czy zadanie zostało wykonane poprawnie, czyli czy student uzyskał wynik pozwalający zaliczyć zadanie.

Jeżeli zadanie zostało wykonane poprawnie:

System informuje o aktualizacji profilu kompetencji.

Potwierdzone umiejętności studenta zostają zaktualizowane na podstawie wyników zadania.

Jeżeli zadanie nie zostało wykonane poprawnie:

Profil kompetencji nie zostaje zaktualizowany.

Student nadal może przeglądać swój feedback.

5. User flow pracodawcy / rekrutera

5.1. Logowanie i wejście do panelu firmy

Pracodawca wchodzi na stronę główną.

Wybiera rolę pracodawcy / rekrutera.

Przechodzi do logowania lub rejestracji.

Uwierzytelnia się za pomocą dostępnego mechanizmu logowania.

System sprawdza poprawność danych.

Jeżeli dane są niepoprawne:

System wyświetla komunikat o błędzie.

Pracodawca może spróbować ponownie lub zresetować hasło.

Jeżeli dane są poprawne:

Pracodawca zostaje przekierowany do panelu firmy.

5.2. Panel firmy

Panel firmy jest głównym miejscem zarządzania procesami rekrutacyjnymi.

Zawiera następujące sekcje:

Aktywne oferty.

Dodaj ofertę / zadanie.

Rozpoczęte aplikacje.

Przesłane rozwiązania.

Rozwiązania oczekujące na ocenę.

Zakończone procesy.

Każda sekcja umożliwia przejście do odpowiedniej listy i szczegółów procesu.

5.3. Tworzenie oferty pracy

Pracodawca wybiera opcję dodania oferty.

System wyświetla formularz tworzenia oferty.

Pracodawca wprowadza informacje o ofercie.

Zapisuje ofertę.

Oferta zostaje utworzona i może zostać wykorzystana do przypisania zadania.

Oferta i zadanie są w relacji 1:1

5.4. Tworzenie zadania rekrutacyjnego

Pracodawca wybiera opcję dodania zadania.

System wyświetla formularz tworzenia zadania.

Pracodawca wprowadza:

Tytuł zadania.

Wstępny opis.

Szczegółowy opis.

Limit czasu.

Termin oddania.

Próg zaliczenia.

Wymagane umiejętności.

Pracodawca definiuje rubrykę oceny, czyli kryteria, ich wagi i maksymalną liczbę punktów.

W aplikacji istnieją gotowe szablony zadań wraz z rubrykami do obecnych w platformie skilli (np. C#)

Pracodawca ma możliwość wyboru szablonu zadania z gotową rubryką (lub tworzenie od zera), edycja szablonu, ustawienie limitu zgłoszeń, formatu odpowiedzi i skilli.

Następnie system sprawdza, czy istnieje oferta pracy, do której zadanie powinno zostać przypisane.

Jeżeli oferta już istnieje:

Pracodawca wybiera istniejącą ofertę.

Zadanie zostaje przypisane do wybranej oferty.

Jeżeli oferta nie istnieje:

Pracodawca tworzy nową ofertę.

Następnie przypisuje zadanie do nowej oferty.

Po przypisaniu zadania:

Pracodawca może opublikować zadanie.

Zadanie staje się dostępne dla studentów zgodnie ze statusem oferty i zadania.
Student wchodząc w ofertę z zadaniem jeszcze przed zgłoszeniem się do niego widzi wstępny opis, czyli na czym zadanie będzie polegało, co należy przesłać i co będzie oceniane (kryteria rubryki wraz ze stopniami ocen). Szczegółowa treść zadania będzie widoczna po rozpoczęciu zadania.

5.5. Zarządzanie aktywnymi ofertami i zadaniami

Pracodawca może przeglądać aktywne oferty i przypisane do nich zadania.

Może przejść do szczegółów oferty lub zadania, aby sprawdzić ich dane i zarządzać nimi.

5.6. Przeglądanie zgłoszeń

Pracodawca może przeglądać:

Rozpoczęte aplikacje.

Przesłane rozwiązania.

Rozwiązania oczekujące na ocenę.

Zakończone procesy.

Po wybraniu zgłoszenia przechodzi do szczegółów studenta, zadania i przesłanego rozwiązania.

5.7. Ocenianie rozwiązania

Pracodawca otwiera przesłane rozwiązanie.

Zapoznaje się z treścią rozwiązania i załącznikami.

Otwiera rubrykę oceny przypisaną do zadania.

Ocenia rozwiązanie według poszczególnych kryteriów.

Przyznaje punkty za każde kryterium, każde kryterium ma poziom gdzie 0 oznacza najniższy a kolejne oznaczają coraz wyższe (konkretny przykład jest w pliku RubrykaPrzyklad.png i OcenaPrzyklad.png), pracodawca wybiera dokładnie jeden poziom na kryterium, musi dodać krótki komentarz do każdego kryterium (limit 100-200 znaków) oraz ogólny feedback. Dłuższy komentarz jest opcjonalny.

Może dodać komentarze do kryteriów.

Dodaje ogólny feedback.

Zatwierdza ocenę.

System:

Oblicza wynik końcowy na podstawie punktów i wag.

Sprawdza, czy student osiągnął próg zaliczenia.

Zapisuje ocenę.

Aktualizuje status zgłoszenia.

Udostępnia studentowi wynik i feedback.

5.8. Feedback i dalszy etap rekrutacji

Po ocenie rozwiązania pracodawca podejmuje decyzję dotyczącą dalszego procesu rekrutacji.

Możliwe zakończenia:

Pozytywna ocena i zaproszenie do kolejnego etapu

Pracodawca ocenia zadanie pozytywnie.

Decyduje o zaproszeniu studenta do kolejnego etapu.

Student otrzymuje informację o pozytywnym wyniku.

Proces przechodzi do kolejnego etapu rekrutacji.

Brak przejścia do kolejnego etapu

Pracodawca decyduje, że student nie przechodzi dalej.

Student otrzymuje informację o zakończeniu procesu.

Proces zostaje oznaczony jako zakończony.

Zadanie niezaliczone

Student otrzymuje informację o wyniku i feedback.

Profil kompetencji nie zostaje zaktualizowany.

Proces zostaje zakończony lub pozostaje w stanie wynikającym z decyzji pracodawcy.

6. Statusy procesów

Statusy powinny być obsługiwane przez backend i przekazywane frontendowi w odpowiedzi API.

6.1. Statusy zadania wykonywanego przez studenta

Proponowana kolejność zgodna z diagramem:

Nie rozpoczęto – student jeszcze nie rozpoczął realizacji zadania.

W realizacji – student rozpoczął wykonywanie zadania.

Przesłane do oceny – student przesłał rozwiązanie.

W trakcie oceny – pracodawca ocenia rozwiązanie.

Zakończony proces – ocena została zakończona.

Sprawdzenie feedbacku – student zapoznaje się z wynikiem i informacją zwrotną.

Uwaga: „Sprawdzenie feedbacku” jest czynnością użytkownika, a niekoniecznie osobnym statusem w bazie danych. Można je obsłużyć jako informację o przeczytaniu feedbacku.

6.2. Statusy aplikacji w panelu pracodawcy

Panel firmy powinien umożliwiać przeglądanie zgłoszeń w podziale na:

Rozpoczęte aplikacje.

Przesłane rozwiązania.

Rozwiązania oczekujące na ocenę.

Zakończone procesy.

6.3. Statusy oferty

Zgodnie ze schematem:

Otwarta.

Zamknięta.

oferta może mieć ,,limit zgłoszeń osiągnięty"

6.4. Statusy dalszego procesu rekrutacji

Po ocenie zadania proces może:

Przejść do kolejnego etapu.

Zostać zakończony bez przejścia dalej.

Dokładne wartości statusów powinny zostać wspólnie ustalone przez frontend i backend.

7. Najważniejsze widoki aplikacji

7.1. Widoki wspólne

Strona główna.

Wybór roli.

Logowanie.

Rejestracja.

Reset hasła.

Komunikaty błędów i potwierdzeń.

7.2. Widoki studenta

Strona główna studenta.

Wyszukiwarka ofert i zadań.

Lista ofert i zadań.

Szczegóły oferty.

Szczegóły zadania.

Formularz uzupełniania profilu.

Akceptacja warunków i zgód.

Widok realizacji zadania.

Przesyłanie rozwiązania.

Potwierdzenie przesłania rozwiązania.

Profil studenta.

Umiejętności i kompetencje.

Lista moich rekrutacji i zgłoszeń.

Szczegóły zgłoszenia.

Wynik oceny i feedback.

7.3. Widoki pracodawcy

Logowanie i rejestracja pracodawcy.

Panel firmy.

Aktywne oferty.

Formularz tworzenia oferty.

Formularz edycji oferty.

Lista zadań.

Formularz tworzenia zadania.

Formularz edycji zadania.

Konfiguracja rubryki oceny.

Rozpoczęte aplikacje.

Przesłane rozwiązania.

Rozwiązania oczekujące na ocenę.

Szczegóły rozwiązania.

Formularz oceniania.

Zakończone procesy.

Szczegóły procesu rekrutacyjnego.

8. Ważne zasady implementacyjne dla frontendu

Aplikacja powinna rozdzielać widoki studenta i pracodawcy.

Użytkownik powinien widzieć tylko funkcjonalności dostępne dla swojej roli.

Niezalogowany student może przeglądać oferty i zadania, ale przed rozpoczęciem zadania musi się zalogować lub zarejestrować.

Po logowaniu użytkownik powinien wrócić do zadania, które wcześniej wybrał.

Formularze powinny posiadać walidację i czytelne komunikaty błędów.

Każdy proces asynchroniczny powinien uwzględniać stany ładowania, błędu i braku danych.

Frontend nie może samodzielnie ustalać, czy zadanie zostało zaliczone. Wynik i status są wyznaczane przez backend.

Frontend nie może być jedynym miejscem kontroli limitu czasu.

Po przesłaniu rozwiązania student powinien otrzymać potwierdzenie.

Po wystawieniu oceny student powinien mieć dostęp do wyniku i feedbacku.

Aktualizacja profilu kompetencji powinna wynikać z danych zwróconych przez backend.

9. Informacje wymagające doprecyzowania

Rozstrzygam rzeczy wątpliwe:

Czy student może przesłać rozwiązanie po upływie limitu czasu? Diagram sugeruje, że tak, ale wymaga to potwierdzenia. - MOŻE

Czy student może wielokrotnie zapisywać wersję roboczą i poprawiać rozwiązanie przed wysłaniem?

Czy po wysłaniu rozwiązania student może je edytować? - NIE

Czy pracodawca może ocenić rozwiązanie niezaliczone i mimo to zaprosić studenta do kolejnego etapu? - TAK

Czy student może aplikować na kilka zadań w ramach jednej oferty? - NIE, DO JEDNEJ OFERTY JEST PRZYPISANE JEDNO ZADANIE

Czy pracodawca może opublikować zadanie bez przypisanej oferty? - NIE

Czy logowanie będzie realizowane przez Microsoft Authenticator, Google OAuth czy standardowe konto aplikacji? Diagram zawiera odniesienie do Microsoft Authenticator, a docelowy mechanizm wymaga potwierdzenia. - MICROSOFT AUTHENTICATOR

Czy student otrzymuje powiadomienie o ocenie i zaproszeniu do kolejnego etapu? - TAK

Czy kolejne etapy rekrutacji będą obsługiwane w aplikacji, czy tylko oznaczane jako dalszy proces? -TYLKO JAKO DALSZY PROCES

10. Instrukcje dla Cursor AI

Ten dokument opisuje docelowe przepływy użytkowników aplikacji.

Podczas tworzenia frontendu:

Zachowaj podział na role Student i Pracodawca.

Zaimplementuj widoki zgodnie z opisanymi przepływami.

Zachowaj możliwość powrotu do wcześniej wybranego zadania po logowaniu.

Nie pomijaj alternatywnych ścieżek, takich jak błędne logowanie, błędna walidacja formularza czy przekroczenie czasu.

Korzystaj z ustalonego kontraktu REST API i modeli TypeScript.

Nie wymyślaj dodatkowych funkcjonalności, których nie opisano w tym dokumencie.

Nie implementuj logiki biznesowej należącej do backendu.

Jeśli brakuje informacji, wskaż brak i zaproponuj wariant do zatwierdzenia.

Zachowaj prostotę rozwiązania. Jest to bardzo lekkie MVP, więc nie twórz rozbudowanych, niepotrzebnych modułów.

Przed implementacją przeanalizuj dokument, istniejącą strukturę projektu i kontrakt API. Zaproponuj kolejność tworzenia widoków i komponentów. Nie zmieniaj samodzielnie ustalonego modelu danych ani endpointów API.