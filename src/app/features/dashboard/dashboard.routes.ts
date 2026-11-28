import { Routes } from '@angular/router';
import { roleGuard } from '@core/auth/guards/role.guard';

export const DASHBOARD_ROUTES: Routes = [
  {
    path: '',
    canActivate: [roleGuard],
    data: { roles: ['SUPER-ADMIN', 'ADMIN'] },
    loadComponent: () => import('./pages/dashboard/dashboard').then((m) => m.Dashboard),
  },
];
