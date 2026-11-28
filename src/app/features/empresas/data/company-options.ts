import { BadgeSeverity } from '@shared/ui/badge/badge';

export const PLANO_OPTIONS = [
  { label: 'Trial (30 dias)', value: 'trial' },
  { label: 'Básico', value: 'basico' },
  { label: 'Profissional', value: 'profissional' },
  { label: 'Enterprise', value: 'enterprise' },
];

const PLANO_SEVERITY: Record<string, BadgeSeverity> = {
  trial: 'warn',
  basico: 'neutral',
  profissional: 'info',
  enterprise: 'accent',
};

export function formatarPlano(plano?: string): string {
  if (!plano) return 'Não definido';
  return PLANO_OPTIONS.find((p) => p.value === plano)?.label ?? plano;
}

export function planoSeverity(plano?: string): BadgeSeverity {
  return (plano && PLANO_SEVERITY[plano]) || 'neutral';
}
