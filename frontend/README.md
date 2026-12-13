# Frontend --- Platforma rekrutacyjna (Angular)

Dokumentacja produktu i kontrakt API: [`../docs`](../docs). Typy DTO
(`src/app/core/models/api.models.ts`) odpowiadają `API_CONTRACT.md` v1.1.

## Uruchomienie

```bash
cd frontend
npm install
npm start          # http://localhost:4200, lokalne API na porcie 5000
npm run build      # build produkcyjny (prawdziwe API)
npm test           # testy jednostkowe (Vitest)
```

## Mock API a prawdziwe API

Jedno miejsce konfiguracji: `src/environments/`.

| Plik                         | Używany przez       | `useMockApi` |
|------------------------------|---------------------|--------------|
| `environment.development.ts` | `ng serve`          | `false`       |
| `environment.ts`             | `ng build` (prod.)  | `false`      |

Uruchom backend zgodnie z [instrukcją](../backend/README.md). Dev-server
przekierowuje `/api` na `localhost:5000` przez `proxy.conf.json`.
Aby użyć symulacji, ustaw `useMockApi: true` w `environment.development.ts`.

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

