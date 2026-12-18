using System.Text.Json;

namespace Platforma.Api.Offers;

internal sealed record TemplateCriterion(
    string Name, string Description, int Weight, int SortOrder, Guid? SkillId, bool UseChosenLanguage, string[] Levels);

internal static class TaskTemplateCatalog
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static IReadOnlyList<TaskTemplate> All { get; } = Build();

    public static Guid Id(int number) => Guid.Parse($"70000000-0000-4000-8000-{number:D12}");

    public static Guid Skill(int number) => Guid.Parse($"50000000-0000-4000-8000-{number:D12}");

    public static IReadOnlyList<TemplateCriterion> Criteria(TaskTemplate template) =>
        JsonSerializer.Deserialize<List<TemplateCriterion>>(template.CriteriaJson, Json) ?? [];

    public static IReadOnlyList<Guid> SkillIds(TaskTemplate template) =>
        JsonSerializer.Deserialize<List<Guid>>(template.SkillIdsJson, Json) ?? [];

    private static List<TaskTemplate> Build()
    {
        var python = Skill(1);
        var sql = Skill(6);
        var excel = Skill(7);
        var powerBi = Skill(8);
        var js = Skill(13);
        var security = Skill(24);
        var figma = Skill(36);
        var wireframe = Skill(42);
        var seo = Skill(9);
        var copy = Skill(47);
        var social = Skill(48);
        var service = Skill(53);
        var communication = Skill(55);
        var scrum = Skill(71);
        var pandas = Skill(82);

        return
        [
            Item(1, "IT", "Porządkowanie listy zamówień", 90, ["py", "csv", "txt"], [python],
                "Mały sklep dostał eksport zamówień z pustymi mailami, zdublowanymi numerami i sztukami równymi zero.",
                """
                Zostaw tylko zamówienia, które da się zrealizować. Napisz skrypt w Pythonie, który czyta poniższą listę i wypisuje liczbę dobrych zamówień oraz numery odrzuconych z powodem. Zamówienie jest dobre tylko wtedy, gdy numer występuje raz, mail zawiera znak @ i sztuki są większe od zera.

                numer;mail;sztuki
                101;anna@nici.pl;2
                102;;1
                103;jan@nici.pl;0
                101;anna@nici.pl;2
                104;ola@nici.pl;3
                105;zly-mail;1
                106;ewa@nici.pl;4
                107;piotr@nici.pl;2
                """,
                "Dobre zamówienia: 101 (raz), 104, 106 i 107, razem 4. Odrzucone: 102 brak maila, 103 zero sztuk, drugi 101 duplikat, 105 mail bez @.",
                [
                    Criterion("Poprawne odrzucenie wierszy", "Czy skrypt stosuje trzy podane reguły.", 70, python, 1,
                        "Brak skryptu albo wynik nie rozdziela dobrych i złych wierszy.",
                        "Skrypt odrzuca część błędów, ale zostawia duplikat, pusty mail albo zero sztuk.",
                        "Reguły są zastosowane, a jeden numer albo powód nie zgadza się z kluczem.",
                        "Liczba dobrych zamówień i powody odrzuceń zgadzają się z kluczem."),
                    Criterion("Czytelny wynik", "Czy wynik da się sprawdzić bez domyślania się.", 30, null, 2,
                        "Nie da się odczytać, co skrypt zwrócił.",
                        "Wynik jest, ale brakuje powodów albo listy numerów.",
                        "Widać liczbę i numery; powody są skrótowe.",
                        "Liczba, numery i powody są wypisane tak, że wynik da się sprawdzić bez czytania kodu.")
                ]),
            Item(2, "IT", "Sprawdzenie formularza zapisów", 90, ["js", "ts", "txt"], [js],
                "Biblioteka przyjmuje zapisy na warsztat. Formularz ma przepuścić tylko kompletne zgłoszenie.",
                """
                Napisz funkcję czyZapisJestPoprawny. Zwraca prawdę tylko wtedy, gdy mail zawiera @, liczba miejsc jest liczbą od 1 do 4, a zgoda jest równa prawda. W pliku tekstowym podaj wynik dla czterech przypadków:
                1. ola@biblioteka.pl, 2 miejsca, zgoda tak.
                2. ola@biblioteka.pl, 0 miejsc, zgoda tak.
                3. bez-małpy, 1 miejsce, zgoda tak.
                4. ola@biblioteka.pl, 2 miejsca, zgoda nie.
                """,
                "Tylko pierwszy przypadek przechodzi. Pozostałe trzy są odrzucone.",
                [
                    Criterion("Wyniki czterech przypadków", "Czy funkcja rozstrzyga podane dane zgodnie z regułami.", 70, js, 1,
                        "Brak funkcji albo żaden przypadek nie jest rozstrzygnięty.",
                        "Jeden warunek działa, a pozostałe są pominięte albo odwrócone.",
                        "Trzy przypadki mają wynik zgodny z kluczem.",
                        "Wyniki czterech przypadków zgadzają się z trzema regułami."),
                    Criterion("Nazwane warunki", "Czy w rozwiązaniu widać trzy warunki.", 30, null, 2,
                        "Z rozwiązania nie wynika, co jest sprawdzane.",
                        "Widać jeden warunek.",
                        "Widać mail, miejsca i zgodę, ale jeden zakres jest niejasny.",
                        "Przy funkcji widać trzy warunki: @, miejsca 1–4 i zgoda.")
                ]),
            Item(3, "IT", "Zestawienie sprzedaży z trzech dni", 75, ["sql", "txt"], [sql],
                "Sklep papierniczy chce wiedzieć, który produkt sprzedał się najczęściej i który przyniósł największy przychód.",
                """
                Napisz zapytanie do tabeli sprzedaz(dzien, produkt, sztuki, cena). Cena jest za jedną sztukę. Podaj przychód i sztuki każdego produktu oraz wskaż produkt z największą liczbą sztuk i produkt z największym przychodem.

                dzien;produkt;sztuki;cena
                pn;notes;4;12
                pn;długopis;10;3
                wt;notes;2;12
                wt;torba;1;40
                śr;długopis;5;3
                śr;notes;3;12
                """,
                "notes: 9 sztuk i 108 zł. długopis: 15 sztuk i 45 zł. torba: 1 sztuka i 40 zł. Najwięcej sztuk: długopis. Największy przychód: notes.",
                [
                    Criterion("Przychód i sztuki", "Czy zapytanie liczy produkty zgodnie z tabelą.", 70, sql, 1,
                        "Brak zapytania albo wynik nie grupuje produktów.",
                        "Jest grupowanie, ale przychód liczy cenę bez sztuk albo pomija produkt.",
                        "Produkty są policzone, a jedna liczba albo wskazanie lidera nie zgadza się z kluczem.",
                        "Trzy produkty mają sztuki i przychód z klucza, a oba wskazania są trafne."),
                    Criterion("Zapytanie da się powtórzyć", "Czy po samym zapytaniu widać, co jest liczone.", 30, null, 2,
                        "Nie wiadomo, z jakiej tabeli i kolumn liczy zapytanie.",
                        "Zapytanie używa tabeli, ale brakuje grupowania albo mnożenia.",
                        "Zapytanie ma grupowanie i przychód; nazwy wyniku są niejasne.",
                        "Po samym zapytaniu widać produkt, sztuki i przychód.")
                ]),
            Item(4, "IT", "Trzy ryzyka w formularzu logowania", 60, ["md", "pdf", "docx"], [security],
                "Szkoła językowa chce prosty zapis na lekcję próbną i prosi o uwagi przed uruchomieniem formularza. Nie trzeba nic uruchamiać ani używać narzędzia.",
                """
                Formularz prosi o imię, mail i hasło. Hasło jest wpisywane w zwykłe pole i wysyłane w treści maila do sekretariatu. Po trzech błędnych próbach nie ma żadnej reakcji. Wskaż trzy ryzyka. Przy każdym napisz, który element opisu je powoduje i co zmienić bez kupowania programu.
                """,
                "Trzy ryzyka: hasło wysyłane mailem, brak reakcji po błędnych próbach, hasło widoczne przy wpisywaniu.",
                [
                    Criterion("Trzy ryzyka", "Czy uwagi wynikają z opisu formularza.", 70, security, 1,
                        "Brak ryzyk albo uwagi nie wynikają z opisu.",
                        "Jest jedno trafne ryzyko.",
                        "Są dwa trafne ryzyka albo trzecie jest ogólnikiem.",
                        "Są trzy różne ryzyka i każde wynika wprost z opisu formularza."),
                    Criterion("Zmiana bez płatnego narzędzia", "Czy propozycja da się zrobić bez nowego systemu.", 30, null, 2,
                        "Brak propozycji zmian.",
                        "Zmiana wymaga płatnej usługi albo nie da się jej wykonać.",
                        "Przy dwóch ryzykach jest wykonalna zmiana.",
                        "Przy każdym ryzyku jest jedna zmiana, którą szkoła zrobi bez nowego systemu.")
                ]),
            Item(5, "Analiza danych", "Dwa tygodnie w kawiarni", 120, ["xlsx", "png", "pdf"], [excel, powerBi],
                "Dwie kawiarnie, Dworcowa i Parkowa, mają sprzedaż z dwóch tygodni. Właścicielka chce wiedzieć, która miała słabszy drugi tydzień.",
                """
                W pliku kawiarnie.xlsx są kolumny: data, kawiarnia, produkt, sztuki, cena. Cena jest za jedną sztukę. Policz przychód każdej kawiarni w tygodniu 1 (2–8 marca 2026) i tygodniu 2 (9–15 marca 2026). Wskaż kawiarnię, której przychód spadł. W Power BI Desktop zrób jeden wykres tego spadku i zaproponuj promocję jednego produktu do 200 zł, możliwą dla jednej osoby. Dołącz arkusz oraz zrzut wykresu. Plik pbix nie jest potrzebny.
                """,
                "Dworcowa: tydzień 1 = 1176 zł, tydzień 2 = 672 zł. Parkowa: 882 zł, potem 1008 zł. Spadek dotyczy Dworcowej. Największy spadek ma kawa (840 zł do 504 zł), drożdżówka spada z 336 zł do 168 zł. Promocja: kawa, do 200 zł.",
                [
                    Criterion("Porównanie tygodni", "Czy arkusz pokazuje przychód obu kawiarni w obu tygodniach.", 50, excel, 1,
                        "Brak tabeli albo porównanie nie dotyczy dwóch kawiarni i dwóch tygodni.",
                        "Tabela liczy tylko sztuki albo tylko jedną kawiarnię.",
                        "Są przychody obu tygodni, a wskazanie spadku nie zgadza się z kluczem.",
                        "Wskazana kawiarnia i przychody zgadzają się z kluczem."),
                    Criterion("Wykres słabszej kawiarni", "Czy wykres pokazuje spadek wynikający z liczb.", 30, powerBi, 2,
                        "Brak wykresu.",
                        "Wykres jest, ale nie rozdziela tygodni albo kawiarni.",
                        "Widać spadek, a produkt do promocji nie wynika z wykresu.",
                        "Wykres pokazuje spadek jednej kawiarni i produkt, którego ten spadek dotyczy."),
                    Criterion("Promocja za 200 zł", "Czy propozycja mieści się w budżecie jednej osoby.", 20, null, 3,
                        "Brak propozycji albo koszt jest wielokrotnie wyższy.",
                        "Promocja jest ogólna i nie nazywa produktu.",
                        "Produkt jest nazwany, a koszt albo sposób wykonania jest niejasny.",
                        "Jedna promocja mieści się w 200 zł i da się ją zrobić bez dodatkowej osoby.")
                ]),
            Item(6, "Analiza danych", "Wnioski z krótkiej ankiety", 90, ["py", "csv", "txt"], [pandas],
                "Biblioteka zebrała 200 odpowiedzi, czy spotkanie ma być w czwartek czy w piątek oraz o 17:00 czy o 19:00. Ręczne liczenie nie jest rozwiązaniem.",
                """
                Rozwiązaniem jest skrypt w Pythonie, który wczytuje plik ankieta.csv przy pomocy pandas. Kolumny to dzien, godzina i odpowiedz. Wypisz, ile osób wybrało każdy wariant dnia, godziny i odpowiedzi. Wskaż wariant z największą liczbą odpowiedzi „tak” i napisz, czy spotkanie warto robić, jeśli próg to co najmniej 40 osób na „tak” w jednym terminie. Samo podanie liczb bez skryptu, który czyta plik, nie spełnia zadania.
                """,
                "tak/czwartek/17 = 48, tak/czwartek/19 = 22, tak/piatek/17 = 15, tak/piatek/19 = 61. nie: czwartek 17 = 20, czwartek 19 = 12, piatek 17 = 14, piatek 19 = 8. Razem 200. Wygrywa piatek 19. Próg 40 jest spełniony.",
                [
                    Criterion("Analiza pliku w pandas", "Czy skrypt wczytuje CSV przez pandas i podaje warianty.", 70, pandas, 1,
                        "Brak skryptu albo wynik nie pochodzi z pliku.",
                        "Jest skrypt, ale nie używa pandas albo liczy tylko część wierszy.",
                        "Skrypt używa pandas, a jedna liczba nie zgadza się z kluczem.",
                        "Skrypt wczytuje plik przez pandas, a osiem liczb wariantów zgadza się z kluczem."),
                    Criterion("Wniosek przy progu 40", "Czy rekomendacja korzysta z policzonego progu.", 30, null, 2,
                        "Brak wniosku.",
                        "Wniosek nie korzysta z progu.",
                        "Próg jest użyty, ale rekomendacja nie nazywa dnia i godziny.",
                        "Wniosek nazywa dzień i godzinę, które przekraczają próg 40.")
                ]),
            Item(7, "UX/UI", "Ekran zapisów na warsztat", 90, ["png", "pdf"], [wireframe, figma],
                "Dom kultury przyjmuje zapisy na darmowy warsztat ceramiczny. Jest 12 miejsc. Trzeba zaprojektować jeden ekran telefonu, bez stawiania strony.",
                """
                Najpierw zrób prosty szkic układu: co jest na górze, co w środku i co na dole. Potem w darmowym koncie Figma przygotuj jeden ekran telefonu. Muszą być na nim: nazwa warsztatu, data, liczba wolnych miejsc, pole imienia, pole maila, informacja o 12 miejscach i przycisk zapisu. Nie dodawaj kolejnych ekranów. Dołącz szkic i ekran.
                """,
                null,
                [
                    Criterion("Układ informacji", "Czy szkic ustala kolejność potrzebną do zapisu.", 40, wireframe, 1,
                        "Brak szkicu albo nie da się poznać kolejności.",
                        "Szkic ma część pól, ale brakuje przycisku albo liczby miejsc.",
                        "Są pola, przycisk i miejsca; kolejność utrudnia zapis.",
                        "Od góry widać warsztat i datę, potem pola, na dole przycisk."),
                    Criterion("Ekran zapisu", "Czy z układu powstał jeden czytelny ekran.", 40, figma, 2,
                        "Brak ekranu albo nie przypomina telefonu.",
                        "Ekran ma część treści, ale nie da się zrozumieć, co wpisać.",
                        "Są wymagane pola i przycisk; jeden element jest obcięty albo nieczytelny.",
                        "Na jednym ekranie telefonu widać wszystkie wymagane informacje i da się wskazać przycisk zapisu."),
                    Criterion("Zgodność szkicu z ekranem", "Czy ekran przenosi kolejność ze szkicu.", 20, null, 3,
                        "Ekran nie wynika ze szkicu.",
                        "Zgodny jest tylko jeden element.",
                        "Większość układu jest przeniesiona.",
                        "Ekran zachowuje kolejność ze szkicu.")
                ]),
            Item(8, "Marketing", "Posty dla małej księgarni", 90, ["docx", "pdf"], [social, copy],
                "Księgarnia ma jedną osobę, 10 egzemplarzy nowej książki i nie ma budżetu na reklamy.",
                """
                Ułóż plan sześciu publikacji na trzy tygodnie. Przy każdej podaj dzień, co jest na zdjęciu i jedno zdanie tekstu. Zdjęcie musi dać się zrobić telefonem w księgarni. Na końcu napisz jeden pełny post o książce: dla kogo jest i co czytelnik ma zrobić.
                """,
                null,
                [
                    Criterion("Plan sześciu publikacji", "Czy plan da się wykonać jako publikacje jednej osoby.", 50, social, 1,
                        "Brak planu albo publikacje nie dotyczą księgarni.",
                        "Są pojedyncze pomysły, bez dni albo bez kolejności.",
                        "Jest sześć publikacji, ale część wymaga ekipy, studia albo budżetu.",
                        "Sześć publikacji ma dzień, zdjęcie z telefonu i kolejność na trzy tygodnie."),
                    Criterion("Tekst o książce", "Czy post mówi, dla kogo jest książka i co zrobić.", 30, copy, 2,
                        "Brak posta albo tekst nie mówi, o jaką książkę chodzi.",
                        "Tekst nazywa książkę, ale nie mówi, dla kogo jest ani co zrobić.",
                        "Jest adresat albo prośba; brakuje jednego z nich.",
                        "Post mówi, dla kogo jest książka i co czytelnik ma zrobić."),
                    Criterion("Jedna osoba", "Czy całość zrobi jedna osoba telefonem.", 20, null, 3,
                        "Plan wymaga zespołu.",
                        "Większość publikacji wymaga kogoś poza księgarnią.",
                        "Jedna publikacja jest zbyt rozbudowana.",
                        "Całość zrobi jedna osoba telefonem.")
                ]),
            Item(9, "Marketing", "Widoczność podstrony warsztatów", 75, ["docx", "pdf"], [seo],
                "Dom kultury ma podstronę „Zajęcia”. Z samego tytułu nie wiadomo, że chodzi o warsztaty ceramiczne w Krakowie dla początkujących.",
                """
                Obecny tytuł strony to „Zajęcia”, a pierwszy akapit mówi tylko „Zapraszamy na zajęcia”. Zaproponuj nowy tytuł, jeden nagłówek i pierwsze zdanie. Muszą mówić: warsztaty ceramiczne, Kraków, dla początkujących. Wypisz trzy miejsca w tekście, w których ta fraza pojawia się naturalnie. Nie proponuj płatnych reklam.
                """,
                null,
                [
                    Criterion("Tytuł, nagłówek i pierwsze zdanie", "Czy tekst mówi, czym są zajęcia, gdzie i dla kogo.", 70, seo, 1,
                        "Brak propozycji albo tekst nadal mówi tylko „zajęcia”.",
                        "Pojawia się jeden z trzech elementów: ceramika, Kraków, początkujący.",
                        "Są dwa elementy albo fraza jest upchana bez sensu.",
                        "Tytuł, nagłówek i pierwsze zdanie zawierają warsztaty ceramiczne, Kraków i początkujących."),
                    Criterion("Trzy naturalne powtórzenia", "Czy propozycję da się wstawić bez przebudowy serwisu.", 30, null, 2,
                        "Brak listy.",
                        "Jest jedno miejsce.",
                        "Są trzy miejsca, ale brzmią jak lista słów kluczowych.",
                        "Trzy miejsca da się wstawić do istniejącej podstrony bez przebudowy serwisu.")
                ]),
            Item(10, "Sprzedaż i obsługa klienta", "Mail po reklamacji", 45, ["docx", "pdf", "txt"], [service, communication],
                "Sklep z kubkami dostał wiadomość: kubek przyszedł wyszczerbiony. Przy uszkodzeniu w dostawie klient dostaje nowy kubek albo zwrot i sam wybiera. Rabat nie jest możliwy.",
                """
                Napisz odpowiedź do klienta. Przeproś za uszkodzenie, podaj dwa konkretne rozwiązania i napisz, czego potrzebujesz, żeby je wykonać. Nie obwiniaj klienta ani kuriera i nie proponuj rabatu.
                """,
                null,
                [
                    Criterion("Rozstrzygnięcie reklamacji", "Czy mail stosuje zasadę sklepu.", 60, service, 1,
                        "Brak rozwiązania albo odpowiedź odmawia pomocy.",
                        "Jest jedno rozwiązanie albo pojawia się rabat.",
                        "Są wymiana i zwrot, ale klient nie wybiera albo brakuje informacji, co przesłać.",
                        "Mail daje wybór: nowy kubek albo zwrot, i mówi, jakiego zdjęcia lub numeru zamówienia brakuje."),
                    Criterion("Zrozumiała odpowiedź", "Czy klient wie, co ma zrobić.", 40, communication, 2,
                        "Tekst nie wygląda jak odpowiedź do klienta.",
                        "Wiadomo, że sklep odpowiada, ale nie wiadomo, co klient ma zrobić.",
                        "Da się zrozumieć kolejny krok; jest jedno obwinienie albo ogólnik.",
                        "Klient wie, co się stało, jakie ma dwie możliwości i co ma odpisać.")
                ]),
            Item(11, "Zarządzanie projektami", "Sprint szkolnego festiwalu", 75, ["md", "pdf", "docx"], [scrum],
                "Szkolny festiwal jest za trzy tygodnie. Do promocji jest jedna osoba i jeden tydzień pracy.",
                """
                Masz pięć pomysłów: plakat, posty, mail do nauczycieli, strona zapisów, film z drona. Wybierz pracę na jeden tydzień dla jednej osoby. Resztę oznacz jako później. Dla trzech wybranych rzeczy napisz: tytuł, dla kogo jest efekt, kiedy jest skończone i jak poznać, że da się go użyć.
                """,
                null,
                [
                    Criterion("Zakres jednego tygodnia", "Czy zakres mieści się w tygodniu jednej osoby.", 60, scrum, 1,
                        "Brak wyboru albo wszystko jest zaplanowane na teraz.",
                        "Wybrane rzeczy nie mieszczą się w tygodniu jednej osoby.",
                        "Zakres jest możliwy, ale nie wiadomo, co zostało na później.",
                        "Trzy rzeczy mieszczą się w tygodniu, a odłożone są nazwane."),
                    Criterion("Opis trzech efektów", "Czy przy każdej rzeczy wiadomo, kiedy jest gotowa.", 40, null, 2,
                        "Brak opisu wybranych rzeczy.",
                        "Opisy mają sam tytuł.",
                        "Są tytuł i efekt, a brakuje warunku ukończenia albo odbiorcy.",
                        "Każda rzecz ma tytuł, odbiorcę, warunek ukończenia i sposób sprawdzenia.")
                ]),
            Item(12, "Języki obce", "Mail do klienta w wybranym języku", 45, ["docx", "pdf", "txt"], [],
                "Kandydat odpowiada klientowi, który pyta o termin warsztatu i liczbę wolnych miejsc. Pracodawca wybiera jeden język z katalogu.",
                """
                Napisz mail w języku wskazanym przy tym zadaniu. Warsztat jest 12 maja o 17:00, zostało 5 miejsc, zapis wymaga imienia i maila. Odpowiedz na oba pytania i poproś o te dwie dane. Nie dodawaj innej daty ani innej liczby miejsc.
                """,
                "Fakty: 12 maja, 17:00, 5 miejsc, prośba o imię i mail.",
                [
                    LanguageCriterion("Gramatyka", "Czy zdania są poprawne w wybranym języku.", 20, 1,
                        "Tekst nie jest w wybranym języku albo zdania są niezrozumiałe.",
                        "Da się poznać temat, ale błędy zmieniają znaczenie daty, godziny albo liczby.",
                        "Zdania są zrozumiałe; zostają pojedyncze błędy, które nie zmieniają faktów.",
                        "Gramatyka nie przeszkadza w odczytaniu daty, godziny, liczby miejsc i prośby."),
                    LanguageCriterion("Słownictwo", "Czy słowa pasują do zapisu na warsztat.", 20, 2,
                        "Brakuje słów potrzebnych do odpowiedzi.",
                        "Słownictwo jest ogólne i nie nazywa warsztatu, terminu albo miejsc.",
                        "Są potrzebne słowa; jedno jest mylące.",
                        "Słownictwo nazywa warsztat, termin, miejsca i zapis."),
                    LanguageCriterion("Naturalność", "Czy mail brzmi jak wiadomość do klienta, a nie jak tłumaczenie słowo po słowie.", 20, 3,
                        "Tekst jest zlepkiem pojedynczych słów.",
                        "Zdania są poprawne, ale brzmią nienaturalnie w całym mailu.",
                        "Większość maila brzmi naturalnie; jeden fragment jest sztywny.",
                        "Cały mail da się wysłać bez przeredagowania szyku i zwrotów."),
                    LanguageCriterion("Ton biznesowy", "Czy ton jest uprzejmy i konkretny.", 20, 4,
                        "Ton jest nieuprzejmy albo poufały.",
                        "Ton jest neutralny, ale brakuje grzecznego otwarcia albo zakończenia.",
                        "Mail jest uprzejmy; jedna prośba jest zbyt ostra albo zbyt ogólnikowa.",
                        "Mail jest uprzejmy, konkretny i da się go wysłać do klienta."),
                    Criterion("Zgodność z faktami", "Czy mail podaje ustalony termin i liczbę miejsc.", 20, null, 5,
                        "Brak daty i liczby miejsc.",
                        "Jest tylko data albo tylko liczba miejsc.",
                        "Są obie informacje, a prośba o imię i mail jest niejasna.",
                        "Mail podaje 12 maja, 17:00 i 5 miejsc oraz prosi o imię i mail.")
                ], choosesLanguage: true)
        ];
    }

    private static TaskTemplate Item(
        int number, string category, string title, int minutes, string[] formats, Guid[] skills,
        string context, string instructions, string? graderNote, IReadOnlyList<TemplateCriterion> criteria,
        bool choosesLanguage = false) => new()
    {
        TemplateId = Id(number),
        CategoryName = category,
        SortOrder = number,
        Title = title,
        Context = context,
        // Keep the line endings recorded by the AddTaskTemplates migration on every OS.
        Instructions = instructions.Trim().ReplaceLineEndings("\r\n"),
        GraderNote = graderNote,
        TimeLimitMinutes = minutes,
        PassThreshold = 60,
        ResponseFormat = formats,
        ChoosesLanguage = choosesLanguage,
        CriteriaJson = JsonSerializer.Serialize(criteria, Json),
        SkillIdsJson = JsonSerializer.Serialize(skills, Json)
    };

    private static TemplateCriterion Criterion(
        string name, string description, int weight, Guid? skillId, int order, params string[] levels) =>
        new(name, description, weight, order, skillId, false, levels);

    private static TemplateCriterion LanguageCriterion(
        string name, string description, int weight, int order, params string[] levels) =>
        new(name, description, weight, order, null, true, levels);
}
