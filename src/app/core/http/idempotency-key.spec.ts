import { newIdempotencyKey } from './idempotency-key';

describe('newIdempotencyKey', () => {
  it('gera 32 caracteres hex, dentro do formato aceito pelo backend', () => {
    const chave = newIdempotencyKey();
    expect(chave).toMatch(/^[0-9a-f]{32}$/);
    expect(chave).toMatch(/^[A-Za-z0-9_-]{16,128}$/);
  });

  it('gera chaves diferentes a cada chamada', () => {
    const chaves = new Set(Array.from({ length: 500 }, () => newIdempotencyKey()));
    expect(chaves.size).toBe(500);
  });

  it('funciona sem crypto.randomUUID (HTTP fora de contexto seguro)', () => {
    const original = Object.getOwnPropertyDescriptor(Crypto.prototype, 'randomUUID');
    Object.defineProperty(Crypto.prototype, 'randomUUID', { value: undefined, configurable: true });
    try {
      expect(newIdempotencyKey()).toMatch(/^[0-9a-f]{32}$/);
    } finally {
      if (original) Object.defineProperty(Crypto.prototype, 'randomUUID', original);
    }
  });
});
