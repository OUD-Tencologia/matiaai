import { HttpErrorResponse } from '@angular/common/http';

/**
 * Como a tela trata uma falha de pergunta (spec 003, contracts A.6):
 *  - verificar: não dá para saber se foi processada → "Verificar novamente" (mesma chave, sem nova cobrança)
 *  - aguardar:  recusada antes de começar (limite, indisponível, sem crédito) → "Tentar novamente", com espera
 *  - falhou:    definitiva (recusa, conflito, configuração...) → só a mensagem, sem reenvio
 */
export type FailureState = 'verificar' | 'aguardar' | 'falhou';

export interface RagFailure {
  state: FailureState;
  message: string;
  /** segundos a aguardar antes de tentar de novo (Retry-After), quando informado */
  retryAfterSeconds?: number;
  code?: string;
}

interface CorpoDeErro {
  error?: { code?: string; message?: string; details?: { retry_after_seconds?: number } };
}

const VERIFICAR = new Set(['OPERATION_UNCERTAIN', 'OPERATION_IN_PROGRESS']);
const AGUARDAR = new Set(['RAG_RATE_LIMITED', 'RAG_UNAVAILABLE', 'PROVIDER_CREDIT_UNAVAILABLE']);

export const MSG_VERIFICAR =
  'Não foi possível confirmar se a pergunta foi processada. Use "Verificar novamente": a mesma pergunta é conferida, sem nova cobrança.';
const MSG_SEM_CONEXAO =
  'A conexão caiu antes da resposta. Use "Verificar novamente": a mesma pergunta é conferida, sem nova cobrança.';
const MSG_CONFLITO = 'Esta pergunta já foi enviada com outro conteúdo. Envie como uma nova pergunta.';

export function classificarFalha(err: unknown): RagFailure {
  if (!(err instanceof HttpErrorResponse)) return { state: 'verificar', message: MSG_SEM_CONEXAO };
  // Sem resposta do servidor: o pedido pode ter chegado
  if (err.status === 0) return { state: 'verificar', message: MSG_SEM_CONEXAO };

  const erro = (err.error as CorpoDeErro | null)?.error;
  const code = erro?.code;
  const message = erro?.message;

  if (code && VERIFICAR.has(code)) return { state: 'verificar', message: MSG_VERIFICAR, code };
  if (code && AGUARDAR.has(code)) {
    return {
      state: 'aguardar',
      message: message ?? 'O motor de IA está indisponível no momento.',
      retryAfterSeconds: erro?.details?.retry_after_seconds ?? retryAfterDoCabecalho(err),
      code,
    };
  }
  if (code === 'IDEMPOTENCY_KEY_CONFLICT') return { state: 'falhou', message: MSG_CONFLITO, code };
  // Erro interno ou proxy (502/504 sem envelope): pode ter sido processada
  if (err.status >= 500 && !code) return { state: 'verificar', message: MSG_VERIFICAR };
  if (err.status === 500) return { state: 'verificar', message: MSG_VERIFICAR, code };

  return { state: 'falhou', message: message ?? 'Não foi possível processar a pergunta.', code };
}

function retryAfterDoCabecalho(err: HttpErrorResponse): number | undefined {
  const valor = err.headers?.get('Retry-After');
  return valor && /^\d+$/.test(valor) ? Number(valor) : undefined;
}
