import { LlmConfigModel, LlmIaType, LlmProvider } from './llm-config.models';

export const PROVIDER_OPTIONS: { label: string; value: LlmProvider; ia: LlmIaType }[] = [
  { label: 'OpenAI (GPT)', value: 'openai', ia: 'gpt' },
  { label: 'Anthropic (Claude)', value: 'anthropic', ia: 'claude' },
  { label: 'Google (Gemini)', value: 'gemini', ia: 'gemini' },
];

const LOGOS: Record<LlmProvider, { cls: string; text: string }> = {
  openai: { cls: 'logo-openai', text: 'GPT' },
  anthropic: { cls: 'logo-anthropic', text: 'Cl' },
  gemini: { cls: 'logo-google', text: 'G' },
};

export function providerLogo(provider: LlmProvider): { cls: string; text: string } {
  return LOGOS[provider] ?? { cls: 'logo-default', text: 'IA' };
}

export function tempLabel(v: number): string {
  if (v <= 0.3) return 'Conservador';
  if (v <= 0.7) return 'Balanceado';
  if (v <= 1.2) return 'Criativo';
  return 'Muito criativo';
}

/** Campos que o PUT /llm-config/:id aceita. */
export type LlmConfigUpdate = Partial<
  Pick<LlmConfigModel, 'nome' | 'ia_model' | 'api_key' | 'ativo' | 'padrao' | 'max_tokens' | 'temperatura' | 'limite_custo'>
>;
