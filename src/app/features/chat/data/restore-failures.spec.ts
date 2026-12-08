import type { ConversationMessage, MessageOperation } from '@core/conversations/conversation.models';
import { avisoDaOperacao } from './restore-failures';

const pergunta = (status: MessageOperation['status'], extra: Partial<ConversationMessage> = {}): ConversationMessage => ({
  id: 'm1', conversations_id: 'c1', role: 'user', content: 'Qual o prazo?', created_at: '2026-12-08T10:00:00Z',
  metadata: { origin: 'text', request: { conversation_id: null, response_style: null, document_type: 'recurso' } },
  operation: { id: 'op1', idempotency_key: 'k'.repeat(32), kind: 'ask', status, error_code: 'X', error_message: 'Falhou.' },
  ...extra,
});

describe('avisoDaOperacao (reabrir a conversa)', () => {
  it('incerta/processando → "verificar" com a mesma chave e o pedido ORIGINAL (conversa nova continua sem id)', () => {
    for (const s of ['uncertain', 'processing'] as const) {
      const aviso = avisoDaOperacao(pergunta(s), 'c1')!;
      expect(aviso.failure!.state).toBe('verificar');
      expect(aviso.pendingSend).toEqual({ question: 'Qual o prazo?', idempotencyKey: 'k'.repeat(32), conversationId: undefined, documentType: 'recurso', documental: false });
    }
  });

  it('retryable → "aguardar" com reenvio; failed → só a mensagem', () => {
    expect(avisoDaOperacao(pergunta('retryable'), 'c1')!.failure!.state).toBe('aguardar');
    const falhou = avisoDaOperacao(pergunta('failed'), 'c1')!;
    expect(falhou.content).toBe('Falhou.');
    expect(falhou.pendingSend).toBeUndefined();
  });

  it('concluída, resposta da IA ou mensagem antiga sem operação → nenhum aviso', () => {
    expect(avisoDaOperacao(pergunta('completed'), 'c1')).toBeNull();
    expect(avisoDaOperacao({ ...pergunta('uncertain'), role: 'assistant' }, 'c1')).toBeNull();
    expect(avisoDaOperacao({ ...pergunta('uncertain'), operation: undefined }, 'c1')).toBeNull();
  });

  it('pergunta documental sem pedido gravado usa a conversa atual', () => {
    const m = pergunta('uncertain', { metadata: { origin: 'text' } });
    m.operation!.kind = 'document_ask';
    expect(avisoDaOperacao(m, 'c1')!.pendingSend).toEqual(jasmine.objectContaining({ conversationId: 'c1', documental: true }));
  });
});
