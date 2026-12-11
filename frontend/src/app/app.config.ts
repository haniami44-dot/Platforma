import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideRouter, withComponentInputBinding } from '@angular/router';

import { environment } from '../environments/environment';
import { mockApiInterceptor } from './mock/mock-api.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    // withComponentInputBinding: parametry tras (np. :offerId) trafiają do input() komponentów.
    provideRouter(routes, withComponentInputBinding()),
    // Jedyne miejsce przełączania Mock API <-> prawdziwe API: environment.useMockApi.
    // (Kolejne interceptory, np. token Microsoft, dodamy obok.)
    provideHttpClient(withInterceptors(environment.useMockApi ? [mockApiInterceptor] : [])),
  ],
};
