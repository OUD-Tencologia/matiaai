/** Quanto silêncio depois de falar encerra a gravação sozinha. */
export const SILENCIO_PARA_PARAR_MS = 2500;
/** Sem nenhuma fala detectada nesse tempo, encerra (ninguém falou). */
export const ESPERA_SEM_FALA_MS = 8000;
/** Período inicial que mede o ruído do ambiente. */
const CALIBRACAO_MS = 500;
/** Fala contínua mínima para valer como "a pessoa começou a falar" (ignora estalos). */
const FALA_MINIMA_MS = 250;
/** Limites do limiar de fala: nem sensível demais (ruído), nem inalcançável (calibrou com voz). */
const LIMIAR_MIN = 0.008;
const LIMIAR_MAX = 0.04;

/**
 * Detecta fim de fala pelo volume (RMS) do microfone, como no ditado do Claude.
 *
 * - O ruído do ambiente é estimado pelos momentos mais baixos (não pela média), então começar a
 *   falar logo ao clicar não "ensina" a voz como ruído; depois ele se ajusta devagar.
 * - Só conta que a pessoa falou depois de ~250 ms acima do limiar (estalos não contam).
 * - Encerra após `SILENCIO_PARA_PARAR_MS` sem fala, ou `ESPERA_SEM_FALA_MS` se ninguém falou.
 * - `markSpeech` permite outro sinal de fala (ex.: texto parcial do reconhecimento do navegador).
 */
export class SilenceDetector {
  private inicio: number | null = null;
  private anterior: number | null = null;
  private calibracao: number[] = [];
  private ruido = 0;
  private falaAcumulada = 0;
  private falou = false;
  private ultimaFala = 0;

  get limiar(): number {
    return Math.min(LIMIAR_MAX, Math.max(LIMIAR_MIN, this.ruido * 2.5));
  }

  get houveFala(): boolean {
    return this.falou;
  }

  /** Outro sinal de que a pessoa está falando (instante em ms, na mesma escala de `sample`). */
  markSpeech(agora: number): void {
    this.falou = true;
    this.ultimaFala = Math.max(this.ultimaFala, agora);
  }

  /** Registra uma amostra de volume (0 a 1) no instante `agora` (ms). 'stop' = encerrar. */
  sample(rms: number, agora: number): 'continue' | 'stop' {
    if (this.inicio === null) this.inicio = agora;
    const dt = this.anterior === null ? 0 : Math.max(0, agora - this.anterior);
    this.anterior = agora;
    const decorrido = agora - this.inicio;

    if (decorrido < CALIBRACAO_MS) {
      this.calibracao.push(rms);
      this.ruido = percentil(this.calibracao, 0.2);
      return 'continue';
    }

    if (rms > this.limiar) {
      this.falaAcumulada += dt;
      if (this.falaAcumulada >= FALA_MINIMA_MS) this.falou = true;
      this.ultimaFala = agora;
    } else {
      // Silêncio: o ruído acompanha o ambiente (desce rápido, sobe devagar)
      this.ruido = rms < this.ruido ? this.ruido * 0.9 + rms * 0.1 : this.ruido * 0.995 + rms * 0.005;
      if (!this.falou && agora - this.ultimaFala > 400) this.falaAcumulada = 0;
    }

    if (this.falou) return agora - this.ultimaFala >= SILENCIO_PARA_PARAR_MS ? 'stop' : 'continue';
    return decorrido >= ESPERA_SEM_FALA_MS ? 'stop' : 'continue';
  }
}

function percentil(valores: number[], p: number): number {
  const ordenados = [...valores].sort((a, b) => a - b);
  return ordenados[Math.min(ordenados.length - 1, Math.floor(ordenados.length * p))] ?? 0;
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
