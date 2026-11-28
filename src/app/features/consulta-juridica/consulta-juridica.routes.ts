import { Routes } from '@angular/router';

export const CONSULTA_JURIDICA_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/consulta-juridica/consulta-juridica').then((m) => m.ConsultaJuridica),
  },
];
