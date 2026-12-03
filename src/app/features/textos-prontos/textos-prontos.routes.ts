import { Routes } from '@angular/router';

export const TEXTOS_PRONTOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/textos-prontos/textos-prontos').then((m) => m.TextosProntos) },
];
