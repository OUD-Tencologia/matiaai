import { Routes } from '@angular/router';
import { adminGuard } from '@core/auth/guards/admin.guard';

export const EMPRESAS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/empresas/empresas').then((m) => m.EmpresasComponent),
  },
];
