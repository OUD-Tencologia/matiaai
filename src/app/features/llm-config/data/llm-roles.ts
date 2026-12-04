import { LlmConfigModel } from './llm-config.models';

/** Provedores que transcrevem áudio (Claude não recebe áudio). */
export const PROVEDORES_COM_VOZ: ReadonlySet<string> = new Set(['openai', 'gemini']);

/**
 * Modelo que o servidor usa para transcrever a gravação de voz — mesma regra do backend
 * (TranscriptionService.provedores): o padrão, se for OpenAI/Gemini; senão o primeiro
 * OpenAI/Gemini ativo da lista (a API devolve a lista por data de criação).
 */
export function modeloDaVoz(models: readonly LlmConfigModel[]): LlmConfigModel | null {
  const aptos = models.filter((m) => m.ativo && PROVEDORES_COM_VOZ.has(m.provider));
  return aptos.find((m) => m.padrao) ?? aptos[0] ?? null;
}
