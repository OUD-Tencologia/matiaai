import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ChatService } from './chat.service';
import { SilenceDetector, rmsFromBytes } from './audio-meter';

/** Barras da onda na barra de gravação. */
export const BARRAS_ONDA = 80;
/** Intervalo entre barras novas (ms). */
const PASSO_ONDA_MS = 70;

export type VoiceStatus = 'idle' | 'listening' | 'transcribing';

/** Erro com mensagem pronta para mostrar ao usuário. */
export class VoiceInputError extends Error {}

/** Limite de uma pergunta falada; depois disso para sozinho. */
const DURACAO_MAXIMA_MS = 60_000;

interface Callbacks {
  /** Texto final reconhecido (pode ser vazio se nada foi dito). */
  onResult: (texto: string) => void;
  onError: (mensagem: string) => void;
}

/* Tipos mínimos da Web Speech API (não fazem parte do lib.dom do TypeScript). */
interface ReconhecimentoResultado {
  readonly isFinal: boolean;
  readonly 0: { readonly transcript: string };
}
interface Reconhecimento {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ReconhecimentoResultado> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type ReconhecimentoCtor = new () => Reconhecimento;

const MENSAGENS_ERRO: Record<string, string> = {
  'not-allowed': 'Permita o acesso ao microfone nas configurações do navegador para perguntar por voz.',
  'service-not-allowed': 'Permita o acesso ao microfone nas configurações do navegador para perguntar por voz.',
  'audio-capture': 'Nenhum microfone encontrado. Verifique se ele está conectado.',
  'no-speech': 'Não ouvi nada. Toque no microfone e fale sua pergunta.',
};

const CHAVE_VOZ_SERVIDOR = 'matia_voz_servidor';

function lerPreferenciaServidor(): boolean {
  try {
    return localStorage.getItem(CHAVE_VOZ_SERVIDOR) === '1';
  } catch {
    return false;
  }
}

function gravarPreferenciaServidor(): void {
  try {
    localStorage.setItem(CHAVE_VOZ_SERVIDOR, '1');
  } catch {
    // modo privado: vale só nesta sessão
  }
}

/** Mensagem para a falha da transcrição no servidor (o motivo vem em `{ error: { message } }`). */
export function mensagemDeTranscricao(err: unknown): string {
  const status = (err as { status?: number })?.status;
  if (status === 0) return 'Sem conexão com o servidor. Verifique a internet e tente de novo.';
  if (status === 429) return 'Muitas gravações seguidas. Aguarde um minuto e tente de novo.';
  if (status === 413) return 'O áudio ficou longo demais. Grave uma pergunta mais curta.';
  const mensagem = (err as { error?: { error?: { message?: string } } })?.error?.error?.message;
  return mensagem || 'Não foi possível transcrever o áudio. Tente novamente ou digite a pergunta.';
}

/**
 * Pergunta por voz.
 *
 * 1. Usa o reconhecimento de fala do navegador (Chrome, Edge, Safari): o texto aparece ao vivo
 *    em `interim` e não há custo de API.
 * 2. Onde ele não existe (ex.: Firefox) ou falha por rede, grava o áudio (MediaRecorder) e
 *    transcreve no servidor (POST /chat/transcribe).
 *
 * O microfone só funciona em contexto seguro (HTTPS ou localhost).
 */
@Injectable({ providedIn: 'root' })
export class VoiceInputService {
  private readonly chatService = inject(ChatService);

  readonly status = signal<VoiceStatus>('idle');
  /** Texto parcial enquanto a pessoa fala (só no reconhecimento do navegador). */
  readonly interim = signal('');
  /** Volume recente (0 a 1), da barra mais antiga para a mais nova: desenha a onda. */
  readonly levels = signal<number[]>(new Array(BARRAS_ONDA).fill(0));
  /** Segundos desde o início da gravação. */
  readonly elapsed = signal(0);

  private relogio: ReturnType<typeof setInterval> | null = null;
  private medidor: { ctx: AudioContext; raf: number; stream: MediaStream; proprio: boolean; marcarFala: () => void } | null = null;
  /** Invalida aberturas de microfone que terminam depois de parar/cancelar. */
  private sessao = 0;

  private reconhecimento: Reconhecimento | null = null;
  private gravador: MediaRecorder | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /**
   * Depois de uma falha de rede do serviço do navegador (Chromium/Brave não têm o serviço do
   * Google), passa a usar o servidor — e lembra neste navegador para não falhar de novo.
   */
  private usarServidor = lerPreferenciaServidor();

  /** Há algum jeito de capturar voz neste navegador/contexto? */
  get disponivel(): boolean {
    return this.contextoSeguro && (!!this.ctorReconhecimento || this.podeGravar);
  }

  get contextoSeguro(): boolean {
    return typeof window !== 'undefined' && window.isSecureContext;
  }

  private get ctorReconhecimento(): ReconhecimentoCtor | undefined {
    const w = window as unknown as { SpeechRecognition?: ReconhecimentoCtor; webkitSpeechRecognition?: ReconhecimentoCtor };
    return w.SpeechRecognition ?? w.webkitSpeechRecognition;
  }

  private get podeGravar(): boolean {
    return !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
  }

  async start(cb: Callbacks): Promise<void> {
    if (this.status() !== 'idle') return;
    if (!this.contextoSeguro) {
      cb.onError('O microfone só funciona com o sistema aberto em HTTPS. Peça ao administrador para ativar o HTTPS.');
      return;
    }
    const Ctor = this.ctorReconhecimento;
    if (Ctor && !this.usarServidor) this.iniciarReconhecimento(Ctor, cb);
    else if (this.podeGravar) await this.iniciarGravacao(cb);
    else cb.onError('Seu navegador não permite perguntar por voz. Use o Chrome, Edge ou Firefox atualizados.');
  }

  /** Para de ouvir; o texto chega por `onResult`. */
  stop(): void {
    this.limparTimer();
    this.encerrarVisual();
    this.reconhecimento?.stop();
    if (this.gravador?.state === 'recording') this.gravador.stop();
  }

  /** Para sem usar o que foi dito (ex.: saiu da tela). */
  cancel(): void {
    this.limparTimer();
    this.encerrarVisual();
    if (this.reconhecimento) {
      this.reconhecimento.onend = null;
      this.reconhecimento.abort();
      this.reconhecimento = null;
    }
    if (this.gravador) {
      this.gravador.onstop = null;
      if (this.gravador.state === 'recording') this.gravador.stop();
      this.gravador.stream.getTracks().forEach((t) => t.stop());
      this.gravador = null;
    }
    this.interim.set('');
    this.status.set('idle');
  }

  // ── Reconhecimento do navegador ─────────────────────
  private iniciarReconhecimento(Ctor: ReconhecimentoCtor, cb: Callbacks): void {
    const rec = new Ctor();
    rec.lang = 'pt-BR';
    rec.continuous = true;
    rec.interimResults = true;

    let final = '';
    let erro: string | null = null;

    rec.onresult = (e) => {
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) final += r[0].transcript;
        else parcial += r[0].transcript;
      }
      this.interim.set((final + parcial).trim());
      // Palavras reconhecidas = a pessoa ainda está falando (mesmo com volume baixo)
      this.medidor?.marcarFala();
    };
    rec.onerror = (e) => {
      erro = e.error;
      // Serviço do navegador indisponível (ex.: Brave, rede bloqueada): tenta pelo servidor
      if (e.error === 'network' && this.podeGravar) {
        this.usarServidor = true;
        gravarPreferenciaServidor();
      }
    };
    rec.onend = () => {
      this.limparTimer();
      this.encerrarVisual();
      this.reconhecimento = null;
      const texto = (final || this.interim()).trim();
      this.interim.set('');
      this.status.set('idle');
      if (erro && erro !== 'aborted' && !(erro === 'no-speech' && texto)) {
        cb.onError(
          erro === 'network'
            ? 'O reconhecimento de voz do navegador falhou. Toque no microfone de novo: vou transcrever pelo servidor.'
            : MENSAGENS_ERRO[erro] ?? 'Não foi possível usar o microfone agora.',
        );
        return;
      }
      cb.onResult(texto);
    };

    this.reconhecimento = rec;
    this.interim.set('');
    this.status.set('listening');
    this.iniciarRelogio();
    rec.start();
    void this.abrirMedidor();
    this.timer = setTimeout(() => this.stop(), DURACAO_MAXIMA_MS);
  }

  // ── Gravação + transcrição no servidor ──────────────
  private async iniciarGravacao(cb: Callbacks): Promise<void> {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      const nome = (err as DOMException)?.name;
      cb.onError(
        nome === 'NotFoundError' ? MENSAGENS_ERRO['audio-capture'] : MENSAGENS_ERRO['not-allowed'],
      );
      return;
    }

    const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((t) => MediaRecorder.isTypeSupported?.(t));
    const gravador = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
    const partes: Blob[] = [];
    gravador.ondataavailable = (e) => e.data.size && partes.push(e.data);
    gravador.onstop = async () => {
      this.encerrarVisual();
      stream.getTracks().forEach((t) => t.stop());
      this.gravador = null;
      this.status.set('transcribing');
      try {
        const audio = new Blob(partes, { type: gravador.mimeType || 'audio/webm' });
        cb.onResult(audio.size ? await firstValueFrom(this.chatService.transcribe(audio)) : '');
      } catch (err) {
        cb.onError(mensagemDeTranscricao(err));
      } finally {
        this.status.set('idle');
      }
    };

    this.gravador = gravador;
    this.status.set('listening');
    this.iniciarRelogio();
    gravador.start();
    this.iniciarMedidor(stream, false);
    this.timer = setTimeout(() => this.stop(), DURACAO_MAXIMA_MS);
  }

  // ── Onda e parada automática no silêncio ───────────
  /** Reconhecimento do navegador: abre o microfone só para medir o volume (falha = sem onda). */
  private async abrirMedidor(): Promise<void> {
    const sessao = ++this.sessao;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessao !== this.sessao || this.status() !== 'listening') {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.iniciarMedidor(stream, true);
    } catch {
      // sem medidor: a gravação continua; para pelo botão ✓
    }
  }

  private iniciarMedidor(stream: MediaStream, proprio: boolean): void {
    this.pararMedidor();
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const analisador = ctx.createAnalyser();
    analisador.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analisador);
    const dados = new Uint8Array(analisador.fftSize);
    const detector = new SilenceDetector();
    const inicio = performance.now();
    let ultimoPasso = 0;
    let pico = 0;

    const quadro = (agora: number) => {
      if (!this.medidor) return;
      analisador.getByteTimeDomainData(dados);
      const rms = rmsFromBytes(dados);
      pico = Math.max(pico, rms);
      if (agora - ultimoPasso >= PASSO_ONDA_MS) {
        ultimoPasso = agora;
        // Escala perceptiva: fala normal fica entre 30% e 90% da altura
        const nivel = Math.min(1, Math.sqrt(pico * 6));
        pico = 0;
        this.levels.update((l) => [...l.slice(1), nivel]);
      }
      if (detector.sample(rms, agora - inicio) === 'stop') {
        this.stop();
        return;
      }
      this.medidor.raf = requestAnimationFrame(quadro);
    };
    this.medidor = {
      ctx,
      stream,
      proprio,
      raf: requestAnimationFrame(quadro),
      marcarFala: () => detector.markSpeech(performance.now() - inicio),
    };
  }

  private iniciarRelogio(): void {
    this.pararRelogio();
    const inicio = Date.now();
    this.elapsed.set(0);
    this.relogio = setInterval(() => this.elapsed.set(Math.floor((Date.now() - inicio) / 1000)), 250);
  }

  private pararRelogio(): void {
    if (this.relogio) clearInterval(this.relogio);
    this.relogio = null;
    this.elapsed.set(0);
  }

  private pararMedidor(): void {
    this.sessao++;
    const m = this.medidor;
    this.medidor = null;
    if (m) {
      cancelAnimationFrame(m.raf);
      void m.ctx.close().catch(() => undefined);
      if (m.proprio) m.stream.getTracks().forEach((t) => t.stop());
    }
    this.levels.set(new Array(BARRAS_ONDA).fill(0));
  }

  /** Fim da gravação (concluída, cancelada ou com erro): some a onda e o cronômetro. */
  private encerrarVisual(): void {
    this.pararMedidor();
    this.pararRelogio();
  }

  private limparTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
