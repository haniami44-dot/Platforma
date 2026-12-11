import { Routes } from '@angular/router';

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
  // Kolejne ekrany studenta: aplikacje/:applicationId, aplikacje (zob. plan).
  { path: '**', redirectTo: 'oferty' },
];
