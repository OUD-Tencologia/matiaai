/**
 * Chave de idempotência de uma operação (spec 003): identifica UMA pergunta/upload do usuário.
 * Gerada uma vez por envio e reutilizada em qualquer reenvio do mesmo envio.
 *
 * 128 bits de `crypto.getRandomValues` em 32 caracteres hex. Não usa `crypto.randomUUID`, que
 * não existe fora de contexto seguro (o front roda em HTTP no endereço privado da VPS).
 */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Nome do cabeçalho enviado ao backend. */
export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
