import type { ConversationMessage } from '@core/conversations/conversation.models';
import type { ChatMessage } from './chat.models';
import { MSG_VERIFICAR } from './rag-failure';

/**
 * Ao reabrir a conversa (spec 003, US2): pergunta cuja operação não concluiu ganha, logo depois,
 * o aviso do estado — "Verificar novamente"/"Tentar novamente" com a MESMA chave e o MESMO pedido
 * original (metadata.request), ou só a mensagem quando a falha é definitiva.
 */
export function avisoDaOperacao(m: ConversationMessage, conversationId: string): ChatMessage | null {
  const op = m.operation;
  if (m.role !== 'user' || !op || op.status === 'completed' || op.kind === 'upload') return null;

  const pedido = m.metadata?.request;
  const pendingSend = {
    question: m.content,
    idempotencyKey: op.idempotency_key,
    // o pedido original: conversa nova (null) continua null, senão a conferência do backend recusa
    conversationId: pedido ? pedido.conversation_id ?? undefined : conversationId,
    documentType: pedido?.document_type ?? null,
    documental: op.kind === 'document_ask',
  };
  const base = { role: 'assistant' as const, createdAt: new Date(m.created_at) };

  switch (op.status) {
    case 'failed':
      return { ...base, content: op.error_message ?? 'Não foi possível processar a pergunta.', failure: { state: 'falhou', message: op.error_message ?? '', code: op.error_code ?? undefined } };
    case 'retryable':
      return {
        ...base,
        content: op.error_message ?? 'O motor de IA estava indisponível. Você pode tentar novamente.',
        failure: { state: 'aguardar', message: op.error_message ?? '', code: op.error_code ?? undefined },
        pendingSend,
      };
    default: // uncertain | processing
      return { ...base, content: MSG_VERIFICAR, failure: { state: 'verificar', message: MSG_VERIFICAR, code: op.error_code ?? undefined }, pendingSend };
  }
}
