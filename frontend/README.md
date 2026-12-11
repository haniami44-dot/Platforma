# Frontend --- Platforma rekrutacyjna (Angular)

Dokumentacja produktu i kontrakt API: [`../docs`](../docs). Typy DTO
(`src/app/core/models/api.models.ts`) odpowiadają `API_CONTRACT.md` v1.1.

## Uruchomienie

```bash
cd frontend
npm install
npm start          # http://localhost:4200, domyślnie z Mock API
npm run build      # build produkcyjny (prawdziwe API)
npm test           # testy jednostkowe (Vitest)
```

## Mock API a prawdziwe API

Jedno miejsce konfiguracji: `src/environments/`.

| Plik                         | Używany przez       | `useMockApi` |
|------------------------------|---------------------|--------------|
| `environment.development.ts` | `ng serve`          | `true`       |
| `environment.ts`             | `ng build` (prod.)  | `false`      |

Aby pracować z prawdziwym backendem lokalnie: ustaw `useMockApi: false` w
`environment.development.ts` i wskaż adres backendu w `proxy.conf.json`
(`/api` jest przekierowywane przez dev-server).

Symulacja stanów w Mock API (parametr w adresie strony):
`/oferty?mock=error`, `/oferty?mock=empty`, `/oferty?mock=slow`, a w panelu pracodawcy `/panel?mock=unapproved` (konto niezatwierdzone) i `/panel?mock=empty` (brak ofert).

## Struktura

```
src/app/
  core/models/   DTO zgodne z API_CONTRACT.md
  core/api/      serwisy HTTP (jedyne miejsce komunikacji z API), komunikaty błędów
  mock/          Mock API (interceptor) + dane przykładowe
  layout/        nagłówek
  shared/        etykiety i formatowanie
  student/       ekrany studenta (lazy-loaded)
```

