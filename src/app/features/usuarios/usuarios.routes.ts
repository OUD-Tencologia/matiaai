import { Routes } from '@angular/router';
import { roleGuard } from '@core/auth/guards/role.guard';

export const USUARIOS_ROUTES: Routes = [
  {
    path: '',
    canActivate: [roleGuard],
    data: { roles: ['SUPER-ADMIN', 'ADMIN'] },
    loadComponent: () => import('./pages/usuarios/usuarios').then((m) => m.Usuarios),
  },
];
