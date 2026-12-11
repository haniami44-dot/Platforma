import { Routes } from '@angular/router';
import { accessGuard } from './core/auth/guards';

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
  { path: '**', redirectTo: 'oferty' },
];
