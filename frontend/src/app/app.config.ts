import { provideHttpClient, withInterceptors, withNoXsrfProtection } from '@angular/common/http';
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
    // Interceptor przygotowuje CSRF dla zapisów. W trybie mock działa lokalny symulator.
    provideHttpClient(withNoXsrfProtection(), withInterceptors(environment.useMockApi ? [authInterceptor, mockApiInterceptor] : [authInterceptor])),
  ],
};
