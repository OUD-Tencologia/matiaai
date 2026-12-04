import { ESPERA_SEM_FALA_MS, SILENCIO_PARA_PARAR_MS, SilenceDetector, rmsFromBytes } from './audio-meter';

describe('SilenceDetector', () => {
  /** Alimenta o detector a cada 50 ms com o volume dado; devolve o instante em que pediu para parar. */
  const rodar = (d: SilenceDetector, de: number, ate: number, rms: number) => {
    for (let t = de; t <= ate; t += 50) if (d.sample(rms, t) === 'stop') return t;
    return null;
  };

  it('para depois de ~2 s de silêncio que seguem a fala', () => {
    const d = new SilenceDetector();
    expect(rodar(d, 0, 450, 0.004)).toBeNull(); // calibra com o ruído do ambiente
    expect(rodar(d, 500, 3000, 0.12)).toBeNull(); // falando
    expect(d.houveFala).toBeTrue();
    const parou = rodar(d, 3050, 8000, 0.005);
    expect(parou).toBe(3000 + SILENCIO_PARA_PARAR_MS);
  });

  it('pausas curtas no meio da fala não encerram', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 450, 0.004);
    rodar(d, 500, 1500, 0.1);
    expect(rodar(d, 1550, 3500, 0.005)).toBeNull(); // pausa de 2 s
    expect(rodar(d, 3550, 4500, 0.1)).toBeNull();
  });

  it('ninguém falou: encerra depois da espera máxima', () => {
    const d = new SilenceDetector();
    expect(rodar(d, 0, ESPERA_SEM_FALA_MS + 100, 0.004)).toBe(ESPERA_SEM_FALA_MS);
    expect(d.houveFala).toBeFalse();
  });

  it('ambiente barulhento sobe o limiar (o ruído não conta como fala), mas com teto', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 450, 0.012);
    expect(d.limiar).toBeCloseTo(0.03, 3);
    rodar(d, 500, 2000, 0.02);
    expect(d.houveFala).toBeFalse();
    const alto = new SilenceDetector();
    rodar(alto, 0, 450, 0.2);
    expect(alto.limiar).toBe(0.04);
  });

  it('começar a falar logo ao clicar não confunde a voz com ruído', () => {
    const d = new SilenceDetector();
    // 100 ms de silêncio e já fala durante a calibração
    rodar(d, 0, 100, 0.004);
    rodar(d, 150, 450, 0.08);
    expect(d.limiar).toBeLessThan(0.02);
    expect(rodar(d, 500, 6000, 0.06)).toBeNull(); // fala mais baixa que o começo continua valendo
    expect(d.houveFala).toBeTrue();
  });

  it('estalo curto não conta como fala (não encerra em 2,5 s)', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 450, 0.004);
    rodar(d, 500, 550, 0.3); // estalo de 100 ms
    expect(rodar(d, 600, 5000, 0.004)).toBeNull();
    expect(d.houveFala).toBeFalse();
  });

  it('texto do reconhecimento (markSpeech) mantém a gravação aberta', () => {
    const d = new SilenceDetector();
    rodar(d, 0, 450, 0.004);
    for (let t = 500; t <= 6000; t += 50) {
      if (t % 1000 === 0) d.markSpeech(t); // fala baixa, mas o navegador reconhece palavras
      expect(d.sample(0.004, t)).toBe('continue');
    }
    expect(rodar(d, 6050, 9000, 0.004)).toBe(6000 + SILENCIO_PARA_PARAR_MS);
  });

  it('rmsFromBytes: silêncio (128) = 0; sinal cheio ≈ 1', () => {
    expect(rmsFromBytes(new Uint8Array([128, 128, 128]))).toBe(0);
    expect(rmsFromBytes(new Uint8Array([0, 255, 0, 255]))).toBeGreaterThan(0.95);
  });
});
