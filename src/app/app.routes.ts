import { Routes } from '@angular/router';
import { authGuard } from '@core/auth/guards/auth.guard';
import { environment } from '@env/environment';

/**
 * Rotas raiz: apenas redirects e `loadChildren` por área funcional.
 * As URLs são as mesmas de antes da reorganização (spec 002, FR-020).
 */
export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  // Sistema (com layout) — área protegida
  {
    path: 'matia',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () => import('@layout/main-layout/main-layout').then((m) => m.MainLayout),
    children: [
      { path: '', redirectTo: 'chat', pathMatch: 'full' },
      { path: 'chat', loadChildren: () => import('@features/chat/chat.routes').then((m) => m.CHAT_ROUTES) },
      { path: 'dashboard', loadChildren: () => import('@features/dashboard/dashboard.routes').then((m) => m.DASHBOARD_ROUTES) },
      { path: 'admin', loadChildren: () => import('@features/empresas/empresas.routes').then((m) => m.EMPRESAS_ROUTES) },
      { path: 'consulta-juridica', loadChildren: () => import('@features/consulta-juridica/consulta-juridica.routes').then((m) => m.CONSULTA_JURIDICA_ROUTES) },
      { path: 'usuarios', loadChildren: () => import('@features/usuarios/usuarios.routes').then((m) => m.USUARIOS_ROUTES) },
      { path: 'llm-config', loadChildren: () => import('@features/llm-config/llm-config.routes').then((m) => m.LLM_CONFIG_ROUTES) },
      { path: 'templates', loadChildren: () => import('@features/templates/templates.routes').then((m) => m.TEMPLATES_ROUTES) },
      { path: 'assinatura', loadChildren: () => import('@features/assinatura/assinatura.routes').then((m) => m.ASSINATURA_ROUTES) },
      { path: 'documentos', loadChildren: () => import('@features/documentos/documentos.routes').then((m) => m.DOCUMENTOS_ROUTES) },
      { path: 'textos-prontos', loadChildren: () => import('@features/textos-prontos/textos-prontos.routes').then((m) => m.TEXTOS_PRONTOS_ROUTES) },
      { path: 'perfil', loadChildren: () => import('@features/perfil/perfil.routes').then((m) => m.PERFIL_ROUTES) },
    ],
  },

  // Catálogo do design system — somente em desenvolvimento
  ...(environment.production
    ? []
    : [{ path: 'dev/catalog', loadComponent: () => import('./dev/catalog/catalog').then((m) => m.Catalog) }]),

  // Autenticação: /login, /login-two-factor, /reset-password, /forgot-password, /first-access
  { path: '', loadChildren: () => import('@features/auth/auth.routes').then((m) => m.AUTH_ROUTES) },

  // Rota inexistente → login
  { path: '**', redirectTo: 'login' },
];
