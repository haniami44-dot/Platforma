import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { environment } from '../environments/environment';
import { authInterceptor } from './core/auth/auth.interceptor';
import { mockApiInterceptor } from './mock/mock-api.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // withComponentInputBinding: parametry tras (np. :offerId) trafiają do input() komponentów.
    provideRouter(routes, withComponentInputBinding()),
    // Jedyne miejsce przełączania Mock API <-> prawdziwe API: environment.useMockApi.
    // authInterceptor dodaje token; mock musi być ostatni (odpowiada zamiast sieci).
    provideHttpClient(withInterceptors(environment.useMockApi ? [authInterceptor, mockApiInterceptor] : [authInterceptor])),
  ],
};
