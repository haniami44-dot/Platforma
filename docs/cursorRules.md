# Cursor Rules --- MVP platformy rekrutacyjnej

## Rola i zakres

-   Pracuję nad frontendem w Angularze. Backend tworzy inna osoba.
-   Nie twórz backendu, bazy danych ani migracji. Nie zmieniaj kontraktu
    API bez wyraźnej prośby.
-   Celem jest małe MVP do testów na kilku--kilkunastu osobach, nie
    produkt produkcyjny.
-   Priorytet: działający główny przepływ, prostota i szybkie
    uruchomienie.

## Dokumentacja --- źródło prawdy

Przed implementacją sprawdź: - `docs/UserFlow.md` --- zachowanie
aplikacji i procesy użytkownika. - `docs/ERD.md` --- model danych. -
`docs/API_CONTRACT.md` --- endpointy i formaty danych. - makiety PNG ---
wygląd i układ ekranów. - `rubrykaprzyklad.png` oraz `ocenaprzyklad.png`
--- sposób oceniania.

Jeśli pliki są w innym miejscu, odszukaj je w repozytorium. Nie zgaduj
brakujących wymagań. Gdy dokumenty są sprzeczne, wskaż konkretną
sprzeczność i zaproponuj najprostsze rozwiązanie przed kodowaniem.

## Zasady implementacji

-   Używaj istniejącej wersji Angulara, struktury projektu i
    zainstalowanych bibliotek.
-   Nie zmieniaj architektury ani nie dodawaj bibliotek bez wyraźnej
    potrzeby.
-   Twórz małe, czytelne komponenty i serwisy; unikaj nadmiernej
    abstrakcji.
-   Teksty interfejsu pisz po polsku.
-   Dopasowuj ekrany do przekazanych makiet. Jeśli makieta czegoś nie
    określa, wybierz prosty i spójny wariant.
-   Obsługuj podstawowe stany: ładowanie, brak danych, błąd i sukces.
-   Formularze powinny mieć podstawową walidację i czytelne komunikaty.
-   Nie dodawaj funkcji, ekranów ani pól, których nie wymaga UserFlow
    lub makiety.

## API i mocki

-   Cała komunikacja z backendem ma przechodzić przez Angular services,
    a nie bezpośrednio z komponentów.
-   Typy/interfejsy DTO dopasuj do `API_CONTRACT.md`.
-   Jeśli backend jeszcze nie działa, użyj prostych mocków przez serwis
    lub adapter. Nie rozrzucaj przykładowych danych po komponentach.
-   Przygotuj jedno miejsce przełączania mocków na prawdziwe API (np.
    konfiguracja środowiska).
-   Nie wymyślaj endpointów. Jeśli kontrakt nie wystarcza, wypisz
    brakujące informacje do uzgodnienia z backend developerem.
-   Mocki mają służyć do prezentacji i testowania ekranów; nie udawaj,
    że dane są trwale zapisywane na serwerze.

## Współpraca i bezpieczeństwo

-   Nie edytuj `UserFlow.md`, `ERD.md` ani `API_CONTRACT.md` bez
    polecenia.
-   Nie zapisuj sekretów, tokenów ani danych osobowych w kodzie lub
    mockach.
-   Nie implementuj własnego logowania/hasłowania, jeśli logowanie
    zapewnia Microsoft.
-   Szczegółowa treść zadania nie może być pobierana ani ujawniana przed
    rozpoczęciem aplikacji; frontendowe ukrycie nie zastępuje kontroli
    backendu.
-   Nie zakładaj, że frontend może sam rozstrzygać uprawnienia, limity
    aplikacji, terminy lub wynik oceny.

## Sposób pracy agenta

1.  Najpierw krótko opisz, które pliki i ekrany zamierzasz zmienić.
2.  Pracuj etapami, ekran lub przepływ na raz.
3.  Nie przepisuj działających fragmentów bez potrzeby.
4.  Po każdej większej zmianie uruchom dostępne sprawdzenie
    (build/test/lint) i napraw błędy.
5.  Na koniec podaj: co zostało zrobione, jakie pliki zmieniono, jak
    uruchomić projekt i co wymaga podłączenia do backendu.
6.  Jeśli brakuje kluczowej decyzji, zadaj jedno konkretne pytanie
    zamiast zgadywać.
