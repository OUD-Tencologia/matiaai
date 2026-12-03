import { Routes } from '@angular/router';

export const TEMPLATES_ROUTES: Routes = [
  { path: '', loadComponent: () => import('./pages/templates-list/templates-list').then((m) => m.TemplatesList) },
  { path: 'novo', loadComponent: () => import('./pages/template-builder/template-builder').then((m) => m.TemplateBuilder) },
  { path: ':id', loadComponent: () => import('./pages/template-builder/template-builder').then((m) => m.TemplateBuilder) },
];
