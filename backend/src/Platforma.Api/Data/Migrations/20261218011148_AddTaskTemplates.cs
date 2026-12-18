using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace Platforma.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTaskTemplates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "GraderNote",
                table: "tasks",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "task_materials",
                columns: table => new
                {
                    MaterialId = table.Column<Guid>(type: "uuid", nullable: false),
                    TaskId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "text", nullable: false),
                    ContentType = table.Column<string>(type: "text", nullable: false),
                    FileSizeBytes = table.Column<long>(type: "bigint", nullable: false),
                    UploadedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_task_materials", x => x.MaterialId);
                    table.ForeignKey(
                        name: "FK_task_materials_tasks_TaskId",
                        column: x => x.TaskId,
                        principalTable: "tasks",
                        principalColumn: "TaskId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "task_templates",
                columns: table => new
                {
                    TemplateId = table.Column<Guid>(type: "uuid", nullable: false),
                    CategoryName = table.Column<string>(type: "text", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    Title = table.Column<string>(type: "text", nullable: false),
                    Context = table.Column<string>(type: "text", nullable: false),
                    Instructions = table.Column<string>(type: "text", nullable: false),
                    GraderNote = table.Column<string>(type: "text", nullable: true),
                    TimeLimitMinutes = table.Column<int>(type: "integer", nullable: false),
                    PassThreshold = table.Column<int>(type: "integer", nullable: false),
                    ResponseFormat = table.Column<string>(type: "jsonb", nullable: false),
                    ChoosesLanguage = table.Column<bool>(type: "boolean", nullable: false),
                    CriteriaJson = table.Column<string>(type: "jsonb", nullable: false),
                    SkillIdsJson = table.Column<string>(type: "jsonb", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_task_templates", x => x.TemplateId);
                });

            migrationBuilder.CreateTable(
                name: "task_material_contents",
                columns: table => new
                {
                    MaterialId = table.Column<Guid>(type: "uuid", nullable: false),
                    Bytes = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_task_material_contents", x => x.MaterialId);
                    table.ForeignKey(
                        name: "FK_task_material_contents_task_materials_MaterialId",
                        column: x => x.MaterialId,
                        principalTable: "task_materials",
                        principalColumn: "MaterialId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "task_template_files",
                columns: table => new
                {
                    FileId = table.Column<Guid>(type: "uuid", nullable: false),
                    TemplateId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "text", nullable: false),
                    ContentType = table.Column<string>(type: "text", nullable: false),
                    Bytes = table.Column<byte[]>(type: "bytea", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_task_template_files", x => x.FileId);
                    table.ForeignKey(
                        name: "FK_task_template_files_task_templates_TemplateId",
                        column: x => x.TemplateId,
                        principalTable: "task_templates",
                        principalColumn: "TemplateId",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "task_templates",
                columns: new[] { "TemplateId", "CategoryName", "ChoosesLanguage", "Context", "CriteriaJson", "GraderNote", "Instructions", "PassThreshold", "ResponseFormat", "SkillIdsJson", "SortOrder", "TimeLimitMinutes", "Title" },
                values: new object[,]
                {
                    { new Guid("70000000-0000-4000-8000-000000000001"), "IT", false, "Mały sklep dostał eksport zamówień z pustymi mailami, zdublowanymi numerami i sztukami równymi zero.", "[{\"name\":\"Poprawne odrzucenie wierszy\",\"description\":\"Czy skrypt stosuje trzy podane regu\\u0142y.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000001\",\"useChosenLanguage\":false,\"levels\":[\"Brak skryptu albo wynik nie rozdziela dobrych i z\\u0142ych wierszy.\",\"Skrypt odrzuca cz\\u0119\\u015B\\u0107 b\\u0142\\u0119d\\u00F3w, ale zostawia duplikat, pusty mail albo zero sztuk.\",\"Regu\\u0142y s\\u0105 zastosowane, a jeden numer albo pow\\u00F3d nie zgadza si\\u0119 z kluczem.\",\"Liczba dobrych zam\\u00F3wie\\u0144 i powody odrzuce\\u0144 zgadzaj\\u0105 si\\u0119 z kluczem.\"]},{\"name\":\"Czytelny wynik\",\"description\":\"Czy wynik da si\\u0119 sprawdzi\\u0107 bez domy\\u015Blania si\\u0119.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Nie da si\\u0119 odczyta\\u0107, co skrypt zwr\\u00F3ci\\u0142.\",\"Wynik jest, ale brakuje powod\\u00F3w albo listy numer\\u00F3w.\",\"Wida\\u0107 liczb\\u0119 i numery; powody s\\u0105 skr\\u00F3towe.\",\"Liczba, numery i powody s\\u0105 wypisane tak, \\u017Ce wynik da si\\u0119 sprawdzi\\u0107 bez czytania kodu.\"]}]", "Dobre zamówienia: 101 (raz), 104, 106 i 107, razem 4. Odrzucone: 102 brak maila, 103 zero sztuk, drugi 101 duplikat, 105 mail bez @.", "Zostaw tylko zamówienia, które da się zrealizować. Napisz skrypt w Pythonie, który czyta poniższą listę i wypisuje liczbę dobrych zamówień oraz numery odrzuconych z powodem. Zamówienie jest dobre tylko wtedy, gdy numer występuje raz, mail zawiera znak @ i sztuki są większe od zera.\r\n\r\nnumer;mail;sztuki\r\n101;anna@nici.pl;2\r\n102;;1\r\n103;jan@nici.pl;0\r\n101;anna@nici.pl;2\r\n104;ola@nici.pl;3\r\n105;zly-mail;1\r\n106;ewa@nici.pl;4\r\n107;piotr@nici.pl;2", 60, "[\"py\",\"csv\",\"txt\"]", "[\"50000000-0000-4000-8000-000000000001\"]", 1, 90, "Porządkowanie listy zamówień" },
                    { new Guid("70000000-0000-4000-8000-000000000002"), "IT", false, "Biblioteka przyjmuje zapisy na warsztat. Formularz ma przepuścić tylko kompletne zgłoszenie.", "[{\"name\":\"Wyniki czterech przypadk\\u00F3w\",\"description\":\"Czy funkcja rozstrzyga podane dane zgodnie z regu\\u0142ami.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000013\",\"useChosenLanguage\":false,\"levels\":[\"Brak funkcji albo \\u017Caden przypadek nie jest rozstrzygni\\u0119ty.\",\"Jeden warunek dzia\\u0142a, a pozosta\\u0142e s\\u0105 pomini\\u0119te albo odwr\\u00F3cone.\",\"Trzy przypadki maj\\u0105 wynik zgodny z kluczem.\",\"Wyniki czterech przypadk\\u00F3w zgadzaj\\u0105 si\\u0119 z trzema regu\\u0142ami.\"]},{\"name\":\"Nazwane warunki\",\"description\":\"Czy w rozwi\\u0105zaniu wida\\u0107 trzy warunki.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Z rozwi\\u0105zania nie wynika, co jest sprawdzane.\",\"Wida\\u0107 jeden warunek.\",\"Wida\\u0107 mail, miejsca i zgod\\u0119, ale jeden zakres jest niejasny.\",\"Przy funkcji wida\\u0107 trzy warunki: @, miejsca 1\\u20134 i zgoda.\"]}]", "Tylko pierwszy przypadek przechodzi. Pozostałe trzy są odrzucone.", "Napisz funkcję czyZapisJestPoprawny. Zwraca prawdę tylko wtedy, gdy mail zawiera @, liczba miejsc jest liczbą od 1 do 4, a zgoda jest równa prawda. W pliku tekstowym podaj wynik dla czterech przypadków:\r\n1. ola@biblioteka.pl, 2 miejsca, zgoda tak.\r\n2. ola@biblioteka.pl, 0 miejsc, zgoda tak.\r\n3. bez-małpy, 1 miejsce, zgoda tak.\r\n4. ola@biblioteka.pl, 2 miejsca, zgoda nie.", 60, "[\"js\",\"ts\",\"txt\"]", "[\"50000000-0000-4000-8000-000000000013\"]", 2, 90, "Sprawdzenie formularza zapisów" },
                    { new Guid("70000000-0000-4000-8000-000000000003"), "IT", false, "Sklep papierniczy chce wiedzieć, który produkt sprzedał się najczęściej i który przyniósł największy przychód.", "[{\"name\":\"Przych\\u00F3d i sztuki\",\"description\":\"Czy zapytanie liczy produkty zgodnie z tabel\\u0105.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000006\",\"useChosenLanguage\":false,\"levels\":[\"Brak zapytania albo wynik nie grupuje produkt\\u00F3w.\",\"Jest grupowanie, ale przych\\u00F3d liczy cen\\u0119 bez sztuk albo pomija produkt.\",\"Produkty s\\u0105 policzone, a jedna liczba albo wskazanie lidera nie zgadza si\\u0119 z kluczem.\",\"Trzy produkty maj\\u0105 sztuki i przych\\u00F3d z klucza, a oba wskazania s\\u0105 trafne.\"]},{\"name\":\"Zapytanie da si\\u0119 powt\\u00F3rzy\\u0107\",\"description\":\"Czy po samym zapytaniu wida\\u0107, co jest liczone.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Nie wiadomo, z jakiej tabeli i kolumn liczy zapytanie.\",\"Zapytanie u\\u017Cywa tabeli, ale brakuje grupowania albo mno\\u017Cenia.\",\"Zapytanie ma grupowanie i przych\\u00F3d; nazwy wyniku s\\u0105 niejasne.\",\"Po samym zapytaniu wida\\u0107 produkt, sztuki i przych\\u00F3d.\"]}]", "notes: 9 sztuk i 108 zł. długopis: 15 sztuk i 45 zł. torba: 1 sztuka i 40 zł. Najwięcej sztuk: długopis. Największy przychód: notes.", "Napisz zapytanie do tabeli sprzedaz(dzien, produkt, sztuki, cena). Cena jest za jedną sztukę. Podaj przychód i sztuki każdego produktu oraz wskaż produkt z największą liczbą sztuk i produkt z największym przychodem.\r\n\r\ndzien;produkt;sztuki;cena\r\npn;notes;4;12\r\npn;długopis;10;3\r\nwt;notes;2;12\r\nwt;torba;1;40\r\nśr;długopis;5;3\r\nśr;notes;3;12", 60, "[\"sql\",\"txt\"]", "[\"50000000-0000-4000-8000-000000000006\"]", 3, 75, "Zestawienie sprzedaży z trzech dni" },
                    { new Guid("70000000-0000-4000-8000-000000000004"), "IT", false, "Szkoła językowa chce prosty zapis na lekcję próbną i prosi o uwagi przed uruchomieniem formularza. Nie trzeba nic uruchamiać ani używać narzędzia.", "[{\"name\":\"Trzy ryzyka\",\"description\":\"Czy uwagi wynikaj\\u0105 z opisu formularza.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000024\",\"useChosenLanguage\":false,\"levels\":[\"Brak ryzyk albo uwagi nie wynikaj\\u0105 z opisu.\",\"Jest jedno trafne ryzyko.\",\"S\\u0105 dwa trafne ryzyka albo trzecie jest og\\u00F3lnikiem.\",\"S\\u0105 trzy r\\u00F3\\u017Cne ryzyka i ka\\u017Cde wynika wprost z opisu formularza.\"]},{\"name\":\"Zmiana bez p\\u0142atnego narz\\u0119dzia\",\"description\":\"Czy propozycja da si\\u0119 zrobi\\u0107 bez nowego systemu.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak propozycji zmian.\",\"Zmiana wymaga p\\u0142atnej us\\u0142ugi albo nie da si\\u0119 jej wykona\\u0107.\",\"Przy dw\\u00F3ch ryzykach jest wykonalna zmiana.\",\"Przy ka\\u017Cdym ryzyku jest jedna zmiana, kt\\u00F3r\\u0105 szko\\u0142a zrobi bez nowego systemu.\"]}]", "Trzy ryzyka: hasło wysyłane mailem, brak reakcji po błędnych próbach, hasło widoczne przy wpisywaniu.", "Formularz prosi o imię, mail i hasło. Hasło jest wpisywane w zwykłe pole i wysyłane w treści maila do sekretariatu. Po trzech błędnych próbach nie ma żadnej reakcji. Wskaż trzy ryzyka. Przy każdym napisz, który element opisu je powoduje i co zmienić bez kupowania programu.", 60, "[\"md\",\"pdf\",\"docx\"]", "[\"50000000-0000-4000-8000-000000000024\"]", 4, 60, "Trzy ryzyka w formularzu logowania" },
                    { new Guid("70000000-0000-4000-8000-000000000005"), "Analiza danych", false, "Dwie kawiarnie, Dworcowa i Parkowa, mają sprzedaż z dwóch tygodni. Właścicielka chce wiedzieć, która miała słabszy drugi tydzień.", "[{\"name\":\"Por\\u00F3wnanie tygodni\",\"description\":\"Czy arkusz pokazuje przych\\u00F3d obu kawiarni w obu tygodniach.\",\"weight\":50,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000007\",\"useChosenLanguage\":false,\"levels\":[\"Brak tabeli albo por\\u00F3wnanie nie dotyczy dw\\u00F3ch kawiarni i dw\\u00F3ch tygodni.\",\"Tabela liczy tylko sztuki albo tylko jedn\\u0105 kawiarni\\u0119.\",\"S\\u0105 przychody obu tygodni, a wskazanie spadku nie zgadza si\\u0119 z kluczem.\",\"Wskazana kawiarnia i przychody zgadzaj\\u0105 si\\u0119 z kluczem.\"]},{\"name\":\"Wykres s\\u0142abszej kawiarni\",\"description\":\"Czy wykres pokazuje spadek wynikaj\\u0105cy z liczb.\",\"weight\":30,\"sortOrder\":2,\"skillId\":\"50000000-0000-4000-8000-000000000008\",\"useChosenLanguage\":false,\"levels\":[\"Brak wykresu.\",\"Wykres jest, ale nie rozdziela tygodni albo kawiarni.\",\"Wida\\u0107 spadek, a produkt do promocji nie wynika z wykresu.\",\"Wykres pokazuje spadek jednej kawiarni i produkt, kt\\u00F3rego ten spadek dotyczy.\"]},{\"name\":\"Promocja za 200 z\\u0142\",\"description\":\"Czy propozycja mie\\u015Bci si\\u0119 w bud\\u017Cecie jednej osoby.\",\"weight\":20,\"sortOrder\":3,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak propozycji albo koszt jest wielokrotnie wy\\u017Cszy.\",\"Promocja jest og\\u00F3lna i nie nazywa produktu.\",\"Produkt jest nazwany, a koszt albo spos\\u00F3b wykonania jest niejasny.\",\"Jedna promocja mie\\u015Bci si\\u0119 w 200 z\\u0142 i da si\\u0119 j\\u0105 zrobi\\u0107 bez dodatkowej osoby.\"]}]", "Dworcowa: tydzień 1 = 1176 zł, tydzień 2 = 672 zł. Parkowa: 882 zł, potem 1008 zł. Spadek dotyczy Dworcowej. Największy spadek ma kawa (840 zł do 504 zł), drożdżówka spada z 336 zł do 168 zł. Promocja: kawa, do 200 zł.", "W pliku kawiarnie.xlsx są kolumny: data, kawiarnia, produkt, sztuki, cena. Cena jest za jedną sztukę. Policz przychód każdej kawiarni w tygodniu 1 (2–8 marca 2026) i tygodniu 2 (9–15 marca 2026). Wskaż kawiarnię, której przychód spadł. W Power BI Desktop zrób jeden wykres tego spadku i zaproponuj promocję jednego produktu do 200 zł, możliwą dla jednej osoby. Dołącz arkusz oraz zrzut wykresu. Plik pbix nie jest potrzebny.", 60, "[\"xlsx\",\"png\",\"pdf\"]", "[\"50000000-0000-4000-8000-000000000007\",\"50000000-0000-4000-8000-000000000008\"]", 5, 120, "Dwa tygodnie w kawiarni" },
                    { new Guid("70000000-0000-4000-8000-000000000006"), "Analiza danych", false, "Biblioteka zebrała 200 odpowiedzi, czy spotkanie ma być w czwartek czy w piątek oraz o 17:00 czy o 19:00. Ręczne liczenie nie jest rozwiązaniem.", "[{\"name\":\"Analiza pliku w pandas\",\"description\":\"Czy skrypt wczytuje CSV przez pandas i podaje warianty.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000082\",\"useChosenLanguage\":false,\"levels\":[\"Brak skryptu albo wynik nie pochodzi z pliku.\",\"Jest skrypt, ale nie u\\u017Cywa pandas albo liczy tylko cz\\u0119\\u015B\\u0107 wierszy.\",\"Skrypt u\\u017Cywa pandas, a jedna liczba nie zgadza si\\u0119 z kluczem.\",\"Skrypt wczytuje plik przez pandas, a osiem liczb wariant\\u00F3w zgadza si\\u0119 z kluczem.\"]},{\"name\":\"Wniosek przy progu 40\",\"description\":\"Czy rekomendacja korzysta z policzonego progu.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak wniosku.\",\"Wniosek nie korzysta z progu.\",\"Pr\\u00F3g jest u\\u017Cyty, ale rekomendacja nie nazywa dnia i godziny.\",\"Wniosek nazywa dzie\\u0144 i godzin\\u0119, kt\\u00F3re przekraczaj\\u0105 pr\\u00F3g 40.\"]}]", "tak/czwartek/17 = 48, tak/czwartek/19 = 22, tak/piatek/17 = 15, tak/piatek/19 = 61. nie: czwartek 17 = 20, czwartek 19 = 12, piatek 17 = 14, piatek 19 = 8. Razem 200. Wygrywa piatek 19. Próg 40 jest spełniony.", "Rozwiązaniem jest skrypt w Pythonie, który wczytuje plik ankieta.csv przy pomocy pandas. Kolumny to dzien, godzina i odpowiedz. Wypisz, ile osób wybrało każdy wariant dnia, godziny i odpowiedzi. Wskaż wariant z największą liczbą odpowiedzi „tak” i napisz, czy spotkanie warto robić, jeśli próg to co najmniej 40 osób na „tak” w jednym terminie. Samo podanie liczb bez skryptu, który czyta plik, nie spełnia zadania.", 60, "[\"py\",\"csv\",\"txt\"]", "[\"50000000-0000-4000-8000-000000000082\"]", 6, 90, "Wnioski z krótkiej ankiety" },
                    { new Guid("70000000-0000-4000-8000-000000000007"), "UX/UI", false, "Dom kultury przyjmuje zapisy na darmowy warsztat ceramiczny. Jest 12 miejsc. Trzeba zaprojektować jeden ekran telefonu, bez stawiania strony.", "[{\"name\":\"Uk\\u0142ad informacji\",\"description\":\"Czy szkic ustala kolejno\\u015B\\u0107 potrzebn\\u0105 do zapisu.\",\"weight\":40,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000042\",\"useChosenLanguage\":false,\"levels\":[\"Brak szkicu albo nie da si\\u0119 pozna\\u0107 kolejno\\u015Bci.\",\"Szkic ma cz\\u0119\\u015B\\u0107 p\\u00F3l, ale brakuje przycisku albo liczby miejsc.\",\"S\\u0105 pola, przycisk i miejsca; kolejno\\u015B\\u0107 utrudnia zapis.\",\"Od g\\u00F3ry wida\\u0107 warsztat i dat\\u0119, potem pola, na dole przycisk.\"]},{\"name\":\"Ekran zapisu\",\"description\":\"Czy z uk\\u0142adu powsta\\u0142 jeden czytelny ekran.\",\"weight\":40,\"sortOrder\":2,\"skillId\":\"50000000-0000-4000-8000-000000000036\",\"useChosenLanguage\":false,\"levels\":[\"Brak ekranu albo nie przypomina telefonu.\",\"Ekran ma cz\\u0119\\u015B\\u0107 tre\\u015Bci, ale nie da si\\u0119 zrozumie\\u0107, co wpisa\\u0107.\",\"S\\u0105 wymagane pola i przycisk; jeden element jest obci\\u0119ty albo nieczytelny.\",\"Na jednym ekranie telefonu wida\\u0107 wszystkie wymagane informacje i da si\\u0119 wskaza\\u0107 przycisk zapisu.\"]},{\"name\":\"Zgodno\\u015B\\u0107 szkicu z ekranem\",\"description\":\"Czy ekran przenosi kolejno\\u015B\\u0107 ze szkicu.\",\"weight\":20,\"sortOrder\":3,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Ekran nie wynika ze szkicu.\",\"Zgodny jest tylko jeden element.\",\"Wi\\u0119kszo\\u015B\\u0107 uk\\u0142adu jest przeniesiona.\",\"Ekran zachowuje kolejno\\u015B\\u0107 ze szkicu.\"]}]", null, "Najpierw zrób prosty szkic układu: co jest na górze, co w środku i co na dole. Potem w darmowym koncie Figma przygotuj jeden ekran telefonu. Muszą być na nim: nazwa warsztatu, data, liczba wolnych miejsc, pole imienia, pole maila, informacja o 12 miejscach i przycisk zapisu. Nie dodawaj kolejnych ekranów. Dołącz szkic i ekran.", 60, "[\"png\",\"pdf\"]", "[\"50000000-0000-4000-8000-000000000042\",\"50000000-0000-4000-8000-000000000036\"]", 7, 90, "Ekran zapisów na warsztat" },
                    { new Guid("70000000-0000-4000-8000-000000000008"), "Marketing", false, "Księgarnia ma jedną osobę, 10 egzemplarzy nowej książki i nie ma budżetu na reklamy.", "[{\"name\":\"Plan sze\\u015Bciu publikacji\",\"description\":\"Czy plan da si\\u0119 wykona\\u0107 jako publikacje jednej osoby.\",\"weight\":50,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000048\",\"useChosenLanguage\":false,\"levels\":[\"Brak planu albo publikacje nie dotycz\\u0105 ksi\\u0119garni.\",\"S\\u0105 pojedyncze pomys\\u0142y, bez dni albo bez kolejno\\u015Bci.\",\"Jest sze\\u015B\\u0107 publikacji, ale cz\\u0119\\u015B\\u0107 wymaga ekipy, studia albo bud\\u017Cetu.\",\"Sze\\u015B\\u0107 publikacji ma dzie\\u0144, zdj\\u0119cie z telefonu i kolejno\\u015B\\u0107 na trzy tygodnie.\"]},{\"name\":\"Tekst o ksi\\u0105\\u017Cce\",\"description\":\"Czy post m\\u00F3wi, dla kogo jest ksi\\u0105\\u017Cka i co zrobi\\u0107.\",\"weight\":30,\"sortOrder\":2,\"skillId\":\"50000000-0000-4000-8000-000000000047\",\"useChosenLanguage\":false,\"levels\":[\"Brak posta albo tekst nie m\\u00F3wi, o jak\\u0105 ksi\\u0105\\u017Ck\\u0119 chodzi.\",\"Tekst nazywa ksi\\u0105\\u017Ck\\u0119, ale nie m\\u00F3wi, dla kogo jest ani co zrobi\\u0107.\",\"Jest adresat albo pro\\u015Bba; brakuje jednego z nich.\",\"Post m\\u00F3wi, dla kogo jest ksi\\u0105\\u017Cka i co czytelnik ma zrobi\\u0107.\"]},{\"name\":\"Jedna osoba\",\"description\":\"Czy ca\\u0142o\\u015B\\u0107 zrobi jedna osoba telefonem.\",\"weight\":20,\"sortOrder\":3,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Plan wymaga zespo\\u0142u.\",\"Wi\\u0119kszo\\u015B\\u0107 publikacji wymaga kogo\\u015B poza ksi\\u0119garni\\u0105.\",\"Jedna publikacja jest zbyt rozbudowana.\",\"Ca\\u0142o\\u015B\\u0107 zrobi jedna osoba telefonem.\"]}]", null, "Ułóż plan sześciu publikacji na trzy tygodnie. Przy każdej podaj dzień, co jest na zdjęciu i jedno zdanie tekstu. Zdjęcie musi dać się zrobić telefonem w księgarni. Na końcu napisz jeden pełny post o książce: dla kogo jest i co czytelnik ma zrobić.", 60, "[\"docx\",\"pdf\"]", "[\"50000000-0000-4000-8000-000000000048\",\"50000000-0000-4000-8000-000000000047\"]", 8, 90, "Posty dla małej księgarni" },
                    { new Guid("70000000-0000-4000-8000-000000000009"), "Marketing", false, "Dom kultury ma podstronę „Zajęcia”. Z samego tytułu nie wiadomo, że chodzi o warsztaty ceramiczne w Krakowie dla początkujących.", "[{\"name\":\"Tytu\\u0142, nag\\u0142\\u00F3wek i pierwsze zdanie\",\"description\":\"Czy tekst m\\u00F3wi, czym s\\u0105 zaj\\u0119cia, gdzie i dla kogo.\",\"weight\":70,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000009\",\"useChosenLanguage\":false,\"levels\":[\"Brak propozycji albo tekst nadal m\\u00F3wi tylko \\u201Ezaj\\u0119cia\\u201D.\",\"Pojawia si\\u0119 jeden z trzech element\\u00F3w: ceramika, Krak\\u00F3w, pocz\\u0105tkuj\\u0105cy.\",\"S\\u0105 dwa elementy albo fraza jest upchana bez sensu.\",\"Tytu\\u0142, nag\\u0142\\u00F3wek i pierwsze zdanie zawieraj\\u0105 warsztaty ceramiczne, Krak\\u00F3w i pocz\\u0105tkuj\\u0105cych.\"]},{\"name\":\"Trzy naturalne powt\\u00F3rzenia\",\"description\":\"Czy propozycj\\u0119 da si\\u0119 wstawi\\u0107 bez przebudowy serwisu.\",\"weight\":30,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak listy.\",\"Jest jedno miejsce.\",\"S\\u0105 trzy miejsca, ale brzmi\\u0105 jak lista s\\u0142\\u00F3w kluczowych.\",\"Trzy miejsca da si\\u0119 wstawi\\u0107 do istniej\\u0105cej podstrony bez przebudowy serwisu.\"]}]", null, "Obecny tytuł strony to „Zajęcia”, a pierwszy akapit mówi tylko „Zapraszamy na zajęcia”. Zaproponuj nowy tytuł, jeden nagłówek i pierwsze zdanie. Muszą mówić: warsztaty ceramiczne, Kraków, dla początkujących. Wypisz trzy miejsca w tekście, w których ta fraza pojawia się naturalnie. Nie proponuj płatnych reklam.", 60, "[\"docx\",\"pdf\"]", "[\"50000000-0000-4000-8000-000000000009\"]", 9, 75, "Widoczność podstrony warsztatów" },
                    { new Guid("70000000-0000-4000-8000-000000000010"), "Sprzedaż i obsługa klienta", false, "Sklep z kubkami dostał wiadomość: kubek przyszedł wyszczerbiony. Przy uszkodzeniu w dostawie klient dostaje nowy kubek albo zwrot i sam wybiera. Rabat nie jest możliwy.", "[{\"name\":\"Rozstrzygni\\u0119cie reklamacji\",\"description\":\"Czy mail stosuje zasad\\u0119 sklepu.\",\"weight\":60,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000053\",\"useChosenLanguage\":false,\"levels\":[\"Brak rozwi\\u0105zania albo odpowied\\u017A odmawia pomocy.\",\"Jest jedno rozwi\\u0105zanie albo pojawia si\\u0119 rabat.\",\"S\\u0105 wymiana i zwrot, ale klient nie wybiera albo brakuje informacji, co przes\\u0142a\\u0107.\",\"Mail daje wyb\\u00F3r: nowy kubek albo zwrot, i m\\u00F3wi, jakiego zdj\\u0119cia lub numeru zam\\u00F3wienia brakuje.\"]},{\"name\":\"Zrozumia\\u0142a odpowied\\u017A\",\"description\":\"Czy klient wie, co ma zrobi\\u0107.\",\"weight\":40,\"sortOrder\":2,\"skillId\":\"50000000-0000-4000-8000-000000000055\",\"useChosenLanguage\":false,\"levels\":[\"Tekst nie wygl\\u0105da jak odpowied\\u017A do klienta.\",\"Wiadomo, \\u017Ce sklep odpowiada, ale nie wiadomo, co klient ma zrobi\\u0107.\",\"Da si\\u0119 zrozumie\\u0107 kolejny krok; jest jedno obwinienie albo og\\u00F3lnik.\",\"Klient wie, co si\\u0119 sta\\u0142o, jakie ma dwie mo\\u017Cliwo\\u015Bci i co ma odpisa\\u0107.\"]}]", null, "Napisz odpowiedź do klienta. Przeproś za uszkodzenie, podaj dwa konkretne rozwiązania i napisz, czego potrzebujesz, żeby je wykonać. Nie obwiniaj klienta ani kuriera i nie proponuj rabatu.", 60, "[\"docx\",\"pdf\",\"txt\"]", "[\"50000000-0000-4000-8000-000000000053\",\"50000000-0000-4000-8000-000000000055\"]", 10, 45, "Mail po reklamacji" },
                    { new Guid("70000000-0000-4000-8000-000000000011"), "Zarządzanie projektami", false, "Szkolny festiwal jest za trzy tygodnie. Do promocji jest jedna osoba i jeden tydzień pracy.", "[{\"name\":\"Zakres jednego tygodnia\",\"description\":\"Czy zakres mie\\u015Bci si\\u0119 w tygodniu jednej osoby.\",\"weight\":60,\"sortOrder\":1,\"skillId\":\"50000000-0000-4000-8000-000000000071\",\"useChosenLanguage\":false,\"levels\":[\"Brak wyboru albo wszystko jest zaplanowane na teraz.\",\"Wybrane rzeczy nie mieszcz\\u0105 si\\u0119 w tygodniu jednej osoby.\",\"Zakres jest mo\\u017Cliwy, ale nie wiadomo, co zosta\\u0142o na p\\u00F3\\u017Aniej.\",\"Trzy rzeczy mieszcz\\u0105 si\\u0119 w tygodniu, a od\\u0142o\\u017Cone s\\u0105 nazwane.\"]},{\"name\":\"Opis trzech efekt\\u00F3w\",\"description\":\"Czy przy ka\\u017Cdej rzeczy wiadomo, kiedy jest gotowa.\",\"weight\":40,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak opisu wybranych rzeczy.\",\"Opisy maj\\u0105 sam tytu\\u0142.\",\"S\\u0105 tytu\\u0142 i efekt, a brakuje warunku uko\\u0144czenia albo odbiorcy.\",\"Ka\\u017Cda rzecz ma tytu\\u0142, odbiorc\\u0119, warunek uko\\u0144czenia i spos\\u00F3b sprawdzenia.\"]}]", null, "Masz pięć pomysłów: plakat, posty, mail do nauczycieli, strona zapisów, film z drona. Wybierz pracę na jeden tydzień dla jednej osoby. Resztę oznacz jako później. Dla trzech wybranych rzeczy napisz: tytuł, dla kogo jest efekt, kiedy jest skończone i jak poznać, że da się go użyć.", 60, "[\"md\",\"pdf\",\"docx\"]", "[\"50000000-0000-4000-8000-000000000071\"]", 11, 75, "Sprint szkolnego festiwalu" },
                    { new Guid("70000000-0000-4000-8000-000000000012"), "Języki obce", true, "Kandydat odpowiada klientowi, który pyta o termin warsztatu i liczbę wolnych miejsc. Pracodawca wybiera jeden język z katalogu.", "[{\"name\":\"Gramatyka\",\"description\":\"Czy zdania s\\u0105 poprawne w wybranym j\\u0119zyku.\",\"weight\":20,\"sortOrder\":1,\"skillId\":null,\"useChosenLanguage\":true,\"levels\":[\"Tekst nie jest w wybranym j\\u0119zyku albo zdania s\\u0105 niezrozumia\\u0142e.\",\"Da si\\u0119 pozna\\u0107 temat, ale b\\u0142\\u0119dy zmieniaj\\u0105 znaczenie daty, godziny albo liczby.\",\"Zdania s\\u0105 zrozumia\\u0142e; zostaj\\u0105 pojedyncze b\\u0142\\u0119dy, kt\\u00F3re nie zmieniaj\\u0105 fakt\\u00F3w.\",\"Gramatyka nie przeszkadza w odczytaniu daty, godziny, liczby miejsc i pro\\u015Bby.\"]},{\"name\":\"S\\u0142ownictwo\",\"description\":\"Czy s\\u0142owa pasuj\\u0105 do zapisu na warsztat.\",\"weight\":20,\"sortOrder\":2,\"skillId\":null,\"useChosenLanguage\":true,\"levels\":[\"Brakuje s\\u0142\\u00F3w potrzebnych do odpowiedzi.\",\"S\\u0142ownictwo jest og\\u00F3lne i nie nazywa warsztatu, terminu albo miejsc.\",\"S\\u0105 potrzebne s\\u0142owa; jedno jest myl\\u0105ce.\",\"S\\u0142ownictwo nazywa warsztat, termin, miejsca i zapis.\"]},{\"name\":\"Naturalno\\u015B\\u0107\",\"description\":\"Czy mail brzmi jak wiadomo\\u015B\\u0107 do klienta, a nie jak t\\u0142umaczenie s\\u0142owo po s\\u0142owie.\",\"weight\":20,\"sortOrder\":3,\"skillId\":null,\"useChosenLanguage\":true,\"levels\":[\"Tekst jest zlepkiem pojedynczych s\\u0142\\u00F3w.\",\"Zdania s\\u0105 poprawne, ale brzmi\\u0105 nienaturalnie w ca\\u0142ym mailu.\",\"Wi\\u0119kszo\\u015B\\u0107 maila brzmi naturalnie; jeden fragment jest sztywny.\",\"Ca\\u0142y mail da si\\u0119 wys\\u0142a\\u0107 bez przeredagowania szyku i zwrot\\u00F3w.\"]},{\"name\":\"Ton biznesowy\",\"description\":\"Czy ton jest uprzejmy i konkretny.\",\"weight\":20,\"sortOrder\":4,\"skillId\":null,\"useChosenLanguage\":true,\"levels\":[\"Ton jest nieuprzejmy albo poufa\\u0142y.\",\"Ton jest neutralny, ale brakuje grzecznego otwarcia albo zako\\u0144czenia.\",\"Mail jest uprzejmy; jedna pro\\u015Bba jest zbyt ostra albo zbyt og\\u00F3lnikowa.\",\"Mail jest uprzejmy, konkretny i da si\\u0119 go wys\\u0142a\\u0107 do klienta.\"]},{\"name\":\"Zgodno\\u015B\\u0107 z faktami\",\"description\":\"Czy mail podaje ustalony termin i liczb\\u0119 miejsc.\",\"weight\":20,\"sortOrder\":5,\"skillId\":null,\"useChosenLanguage\":false,\"levels\":[\"Brak daty i liczby miejsc.\",\"Jest tylko data albo tylko liczba miejsc.\",\"S\\u0105 obie informacje, a pro\\u015Bba o imi\\u0119 i mail jest niejasna.\",\"Mail podaje 12 maja, 17:00 i 5 miejsc oraz prosi o imi\\u0119 i mail.\"]}]", "Fakty: 12 maja, 17:00, 5 miejsc, prośba o imię i mail.", "Napisz mail w języku wskazanym przy tym zadaniu. Warsztat jest 12 maja o 17:00, zostało 5 miejsc, zapis wymaga imienia i maila. Odpowiedz na oba pytania i poproś o te dwie dane. Nie dodawaj innej daty ani innej liczby miejsc.", 60, "[\"docx\",\"pdf\",\"txt\"]", "[]", 12, 45, "Mail do klienta w wybranym języku" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_task_materials_TaskId_FileName",
                table: "task_materials",
                columns: new[] { "TaskId", "FileName" });

            migrationBuilder.CreateIndex(
                name: "IX_task_template_files_TemplateId_FileName",
                table: "task_template_files",
                columns: new[] { "TemplateId", "FileName" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_task_templates_CategoryName_SortOrder",
                table: "task_templates",
                columns: new[] { "CategoryName", "SortOrder" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "task_material_contents");

            migrationBuilder.DropTable(
                name: "task_template_files");

            migrationBuilder.DropTable(
                name: "task_materials");

            migrationBuilder.DropTable(
                name: "task_templates");

            migrationBuilder.DropColumn(
                name: "GraderNote",
                table: "tasks");
        }
    }
}
