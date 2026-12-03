import { Routes } from '@angular/router';

export const DOCUMENTOS_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/documentos/documentos').then((m) => m.Documentos) },
];
