import { Routes } from '@angular/router';

export const ASSINATURA_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/assinatura/assinatura').then((m) => m.Assinatura) },
];
