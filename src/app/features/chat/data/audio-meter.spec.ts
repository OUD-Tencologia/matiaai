import { ESPERA_SEM_FALA_MS, SILENCIO_PARA_PARAR_MS, SilenceDetector, rmsFromBytes } from './audio-meter';

describe('SilenceDetector', () => {
  /** Alimenta o detector a cada 50 ms com o volume dado; devolve o instante em que pediu para parar. */
  const rodar = (d: SilenceDetector, de: number, ate: number, rms: number) => {
    for (let t = de; t <= ate; t += 50) if (d.sample(rms, t) === 'stop') return t;
    return null;
  };

  it('para depois de ~2 s de silêncio que seguem a fala', () => {
    const d = new SilenceDetector();
    expect(rodar(d, 0, 400, 0.004)).toBeNull(); // calibra com o ruído do ambiente
    expect(rodar(d, 450, 3000, 0.12)).toBeNull(); // falando
    expect(d.houveFala).toBeTrue();
    const parou = rodar(d, 3050, 8000, 0.005);
    expect(parou).toBe(3000 + SILENCIO_PARA_PARAR_MS);
  });

  it('pausas curtas no meio da fala não encerram', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 400, 0.004);
    rodar(d, 450, 1500, 0.1);
    expect(rodar(d, 1550, 2500, 0.005)).toBeNull(); // pausa de 1 s
    expect(rodar(d, 2550, 3500, 0.1)).toBeNull();
  });

  it('ninguém falou: encerra depois da espera máxima', () => {
    const d = new SilenceDetector();
    expect(rodar(d, 0, ESPERA_SEM_FALA_MS + 100, 0.004)).toBe(ESPERA_SEM_FALA_MS);
    expect(d.houveFala).toBeFalse();
  });

  it('ambiente barulhento sobe o limiar (o ruído não conta como fala)', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 400, 0.03);
    expect(d.limiar).toBeCloseTo(0.09, 2);
    rodar(d, 450, 2000, 0.035);
    expect(d.houveFala).toBeFalse();
  });

  it('rmsFromBytes: silêncio (128) = 0; sinal cheio ≈ 1', () => {
    expect(rmsFromBytes(new Uint8Array([128, 128, 128]))).toBe(0);
    expect(rmsFromBytes(new Uint8Array([0, 255, 0, 255]))).toBeGreaterThan(0.95);
  });
});
