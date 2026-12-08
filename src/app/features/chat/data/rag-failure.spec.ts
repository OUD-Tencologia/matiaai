import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { classificarFalha } from './rag-failure';

const erro = (status: number, code?: string, extra: Record<string, unknown> = {}, headers?: HttpHeaders) =>
  new HttpErrorResponse({ status, headers, error: code ? { success: false, error: { code, message: `msg ${code}`, ...extra } } : null });

describe('classificarFalha (spec 003, A.6)', () => {
  it('incerto e em andamento → verificar', () => {
    expect(classificarFalha(erro(504, 'OPERATION_UNCERTAIN')).state).toBe('verificar');
    expect(classificarFalha(erro(409, 'OPERATION_IN_PROGRESS')).state).toBe('verificar');
  });

  it('sem conexão, erro não-HTTP e 502/504 sem envelope (proxy) → verificar', () => {
    expect(classificarFalha(new HttpErrorResponse({ status: 0 })).state).toBe('verificar');
    expect(classificarFalha(new Error('x')).state).toBe('verificar');
    expect(classificarFalha(erro(504)).state).toBe('verificar');
    expect(classificarFalha(erro(502)).state).toBe('verificar');
  });

  it('limite/indisponível/sem crédito → aguardar, com o Retry-After do corpo ou do cabeçalho', () => {
    const r1 = classificarFalha(erro(429, 'RAG_RATE_LIMITED', { details: { retry_after_seconds: 30 } }));
    expect(r1).toEqual(jasmine.objectContaining({ state: 'aguardar', retryAfterSeconds: 30, message: 'msg RAG_RATE_LIMITED' }));
    const r2 = classificarFalha(erro(503, 'RAG_UNAVAILABLE', {}, new HttpHeaders({ 'Retry-After': '12' })));
    expect(r2).toEqual(jasmine.objectContaining({ state: 'aguardar', retryAfterSeconds: 12 }));
    expect(classificarFalha(erro(503, 'PROVIDER_CREDIT_UNAVAILABLE')).state).toBe('aguardar');
  });

  it('recusas e erros de configuração → falhou (sem reenvio), com a mensagem do backend', () => {
    for (const [s, c] of [[422, 'RAG_REQUEST_REJECTED'], [502, 'RAG_CONFIGURATION_ERROR'], [502, 'RAG_MODEL_UNAVAILABLE'], [413, 'RAG_BUDGET_EXCEEDED'], [403, 'COMPANY_SUSPENDED'], [404, 'NOT_FOUND']] as const) {
      const r = classificarFalha(erro(s, c));
      expect(r.state).withContext(c).toBe('falhou');
      expect(r.message).toBe(`msg ${c}`);
    }
  });

  it('mesma chave com outro conteúdo → falhou com orientação para nova pergunta', () => {
    const r = classificarFalha(erro(409, 'IDEMPOTENCY_KEY_CONFLICT'));
    expect(r.state).toBe('falhou');
    expect(r.message).toContain('nova pergunta');
  });
});
