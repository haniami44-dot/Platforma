// Konfiguracja produkcyjna (domyślny `ng build`): prawdziwe API.
export const environment = {
  /** true = zapytania /api/* obsługuje Mock API (src/app/mock), false = prawdziwy backend. */
  useMockApi: false,
  /** Base path API z API_CONTRACT.md. */
  apiUrl: '/api',
};
