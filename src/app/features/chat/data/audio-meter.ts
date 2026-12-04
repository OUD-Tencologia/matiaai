/** Quanto silêncio depois de falar encerra a gravação sozinha. */
export const SILENCIO_PARA_PARAR_MS = 2000;
/** Sem nenhuma fala detectada nesse tempo, encerra (ninguém falou). */
export const ESPERA_SEM_FALA_MS = 8000;
/** Período inicial que mede o ruído do ambiente. */
const CALIBRACAO_MS = 400;

/**
 * Detecta fim de fala pelo volume (RMS) do microfone, como no ditado do Claude:
 * mede o ruído do ambiente no começo, considera "fala" o que passa bem acima dele e
 * avisa quando, depois de alguma fala, fica em silêncio por `SILENCIO_PARA_PARAR_MS`.
 */
export class SilenceDetector {
  private inicio: number | null = null;
  private ruido = 0;
  private amostrasRuido = 0;
  private falou = false;
  private ultimaFala = 0;

  /** Limiar de fala: bem acima do ruído medido, com um piso para ambientes muito silenciosos. */
  get limiar(): number {
    return Math.max(0.015, this.ruido * 3);
  }

  get houveFala(): boolean {
    return this.falou;
  }

  /**
   * Registra uma amostra de volume (0 a 1) no instante `agora` (ms).
   * Devolve 'stop' quando a gravação deve encerrar.
   */
  sample(rms: number, agora: number): 'continue' | 'stop' {
    if (this.inicio === null) this.inicio = agora;
    const decorrido = agora - this.inicio;

    if (decorrido < CALIBRACAO_MS && !this.falou) {
      this.ruido = (this.ruido * this.amostrasRuido + rms) / (this.amostrasRuido + 1);
      this.amostrasRuido++;
      return 'continue';
    }

    if (rms > this.limiar) {
      this.falou = true;
      this.ultimaFala = agora;
      return 'continue';
    }

    if (this.falou) return agora - this.ultimaFala >= SILENCIO_PARA_PARAR_MS ? 'stop' : 'continue';
    return decorrido >= ESPERA_SEM_FALA_MS ? 'stop' : 'continue';
  }
}

/** Volume RMS (0 a 1) de um bloco de amostras do AnalyserNode (bytes centrados em 128). */
export function rmsFromBytes(dados: Uint8Array): number {
  let soma = 0;
  for (let i = 0; i < dados.length; i++) {
    const v = (dados[i] - 128) / 128;
    soma += v * v;
  }
  return dados.length ? Math.sqrt(soma / dados.length) : 0;
}
