import { Routes } from '@angular/router';
import { adminGuard } from '@core/auth/guards/admin.guard';

export const LLM_CONFIG_ROUTES: Routes = [
  {
    path: '',
    // Só SUPER-ADMIN: a configuração de LLMs vale para a plataforma inteira
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/llm-config/llm-config').then((m) => m.LlmConfig),
  },
];
