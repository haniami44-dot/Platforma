import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'oferty' },
  {
    path: 'oferty',
    title: 'Oferty',
    loadComponent: () => import('./student/offers/offers-page').then((m) => m.OffersPage),
  },
  // Kolejne ekrany studenta: oferty/:offerId, aplikacje/:applicationId, aplikacje (zob. plan).
  { path: '**', redirectTo: 'oferty' },
];
