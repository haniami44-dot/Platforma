import { Routes } from '@angular/router';
import { accessGuard, employerGuard } from './core/auth/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'oferty' },
  {
    path: 'oferty',
    title: 'Oferty',
    loadComponent: () => import('./student/offers/offers-page').then((m) => m.OffersPage),
  },
  {
    path: 'oferty/:offerId',
    title: 'Szczegóły oferty',
    loadComponent: () =>
      import('./student/offer-details/offer-details-page').then((m) => m.OfferDetailsPage),
  },
  {
    path: 'oferty/:offerId/zadanie',
    title: 'Podgląd zadania',
    loadComponent: () =>
      import('./student/task-preview/task-preview-page').then((m) => m.TaskPreviewPage),
  },
  {
    path: 'oferty/:offerId/aplikuj',
    title: 'Aplikowanie',
    canActivate: [accessGuard({ requireProfile: true })],
    loadComponent: () => import('./student/apply/apply-page').then((m) => m.ApplyPage),
  },
  {
    path: 'aplikacje',
    title: 'Moje rekrutacje',
    canActivate: [accessGuard({ requireProfile: true })],
    loadComponent: () =>
      import('./student/my-applications/my-applications-page').then((m) => m.MyApplicationsPage),
  },
  {
    path: 'aplikacje/:applicationId',
    title: 'Zgłoszenie',
    canActivate: [accessGuard({ requireProfile: true })],
    loadComponent: () =>
      import('./student/application/application-page').then((m) => m.ApplicationPage),
  },
  {
    path: 'logowanie',
    title: 'Logowanie',
    loadComponent: () => import('./student/login/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'logowanie/potwierdz',
    title: 'Potwierdź logowanie',
    loadComponent: () => import('./student/login/email-confirm-page').then((m) => m.EmailConfirmPage),
  },
  {
    path: 'profil',
    title: 'Mój profil',
    canActivate: [accessGuard({ requireProfile: true })],
    loadComponent: () =>
      import('./student/profile/student-profile-page').then((m) => m.StudentProfilePage),
  },
  {
    path: 'profil/uzupelnij',
    title: 'Uzupełnij profil',
    canActivate: [accessGuard({ requireProfile: false })],
    loadComponent: () =>
      import('./student/profile/profile-form-page').then((m) => m.ProfileFormPage),
  },
  // ---- Panel pracodawcy ----
  {
    path: 'panel',
    title: 'Panel pracodawcy',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/offers/employer-offers-page').then((m) => m.EmployerOffersPage),
  },
  {
    path: 'panel/profil',
    title: 'Profil firmy',
    canActivate: [employerGuard({ requireProfile: false })],
    loadComponent: () => import('./employer/profile/employer-profile-page').then((m) => m.EmployerProfilePage),
  },
  {
    path: 'panel/oferty/nowa',
    title: 'Nowa oferta',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/wizard/offer-wizard-page').then((m) => m.OfferWizardPage),
  },
  {
    path: 'panel/oferty/:offerId/edytuj',
    title: 'Edycja oferty',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/wizard/offer-wizard-page').then((m) => m.OfferWizardPage),
  },
  {
    path: 'panel/oferty/:offerId',
    title: 'Szczegóły oferty',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/offer-details/employer-offer-page').then((m) => m.EmployerOfferPage),
  },
  {
    path: 'panel/zgloszenia',
    title: 'Zgłoszenia kandydatów',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/applications/employer-applications-page').then((m) => m.EmployerApplicationsPage),
  },
  {
    path: 'panel/zgloszenia/:applicationId',
    title: 'Ocena zgłoszenia',
    canActivate: [employerGuard({ requireProfile: true })],
    loadComponent: () => import('./employer/applications/application-review-page').then((m) => m.ApplicationReviewPage),
  },
  { path: '**', redirectTo: 'oferty' },
];
