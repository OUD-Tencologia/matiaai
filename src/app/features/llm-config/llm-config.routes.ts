import { Routes } from '@angular/router';

export const LLM_CONFIG_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/llm-config/llm-config').then((m) => m.LlmConfig),
  },
];
