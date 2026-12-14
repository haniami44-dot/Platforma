# Wdrożenie Platformy na Renderze

Render buduje Angulara i ASP.NET Core z głównego `Dockerfile`. Jeden Web Service
serwuje Angulara i API pod wspólnym adresem HTTPS. Lokalnie nadal można uruchamiać
Angulara i API osobno.

## PostgreSQL

1. Utwórz bazę Render Postgres w regionie Frankfurt. Wybierz płatną instancję
   Basic-256 MB z 1 GB dysku na start.
2. Wyłącz dostęp spoza prywatnej sieci Rendera, usuwając reguły z listy IP bazy.
3. W szczegółach bazy znajdź wewnętrzny host, nazwę bazy, użytkownika i hasło.

## Web Service

1. Po włączeniu zmian do `main` połącz repozytorium i wybierz tę gałąź.
2. Wybierz region Frankfurt, instancję Starter i środowisko Docker.
   Pole **Root Directory** zostaw puste. **Dockerfile Path** ustaw na `./Dockerfile`.
3. Ustaw **Pre-Deploy Command** na `dotnet /app/Platforma.Api.dll --migrate`.
   Migracje wykonają się przed uruchomieniem nowej wersji. **Docker Command**
   zostaw puste. **Health Check Path** ustaw na `/health`.
4. Dodaj poniższe zmienne w ustawieniach usługi.

| Zmienna | Wartość |
|---|---|
| `ConnectionStrings__Platforma` | `Host=<wewnętrzny host>;Port=5432;Database=<baza>;Username=<użytkownik>;Password=<hasło>;GSS Encryption Mode=Disable` |
| `Auth__PublicOrigin` | Dokładny adres usługi, np. `https://platforma-twoj-zespol.onrender.com` |

Otwórz adres usługi i wejdź bezpośrednio na `/logowanie`. Sprawdź również
`/health` i `/api/auth/methods`. Jeśli pierwsze wdrożenie ruszyło przed
zapisaniem zmiennych, uruchom je ponownie po ich zapisaniu.

## Logowanie przez e-mail

Na Renderze aplikacja działa w trybie Production. Lokalna skrzynka plikowa
działa tylko w Development. Do początkowych testów za pomocą Resend dodaj
poniższe zmienne w ustawieniach Rendera.

| Zmienna | Wartość |
|---|---|
| `Auth__Smtp__Host` | `smtp.resend.com` |
| `Auth__Smtp__Port` | `587` |
| `Auth__Smtp__Username` | `resend` |
| `Auth__Smtp__Password` | Klucz API Resend |
| `Auth__Smtp__From` | `onboarding@resend.dev` na czas testów |

Z testowym nadawcą Resend wysyła wiadomości wyłącznie na adres przypisany do
konta Resend. Po weryfikacji własnej domeny ustaw adres nadawcy z tej domeny.
Konfigurację Google i Microsoft znajdziesz w [README backendu](../backend/README.md).
Klucze ASP.NET Data Protection są obecnie lokalne dla instancji. W trakcie
wdrożenia rozpoczęte logowanie przez Google lub Microsoft może wymagać
ponowienia. Przed skalowaniem do wielu instancji skonfiguruj wspólny magazyn kluczy.

## Oficjalna dokumentacja

- [Render Web Services](https://render.com/docs/web-services)
- [Render Postgres](https://render.com/docs/postgresql-creating-connecting)
- [Wdrożenia i migracje](https://render.com/docs/deploys)
- [Resend SMTP](https://resend.com/docs/send-with-smtp)
