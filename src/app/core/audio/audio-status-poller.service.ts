import { Injectable, inject } from '@angular/core';
import { NotificationService } from '@core/notification/notification.service';
import { AudioEvidence, AudioEvidenceListItem, isAudioPending } from '@core/models';
import { Subject, firstValueFrom } from 'rxjs';
import { AudioEvidenceApi } from './audio-evidence-api.service';

/** Intervalo da consulta enquanto houver pendências (research R9). */
export const AUDIO_POLL_INTERVAL_MS = 10_000;

/** Estado atualizado de um áudio, para os chips, o painel e a aba "Áudios". */
export type AudioUpdate = Pick<
  AudioEvidenceListItem,
  'id' | 'original_name' | 'status' | 'status_label' | 'conversation_id' | 'progress' | 'failure_message' | 'pending_analyses'
>;

function paraUpdate(a: AudioEvidence | AudioEvidenceListItem): AudioUpdate {
  return {
    id: a.id,
    original_name: a.original_name,
    status: a.status,
    status_label: a.status_label,
    conversation_id: a.conversation_id,
    progress: a.progress ?? null,
    failure_message: a.failure_message ?? null,
    pending_analyses: 'pending_analyses' in a ? a.pending_analyses : a.analyses.filter((x) => x.status === 'gerando').length,
  };
}

const mudou = (a: AudioUpdate, b: AudioUpdate) =>
  a.status !== b.status ||
  a.pending_analyses !== b.pending_analyses ||
  a.progress?.window !== b.progress?.window ||
  a.progress?.windows !== b.progress?.windows;

/**
 * Acompanha transcrições e análises em andamento (spec 007, T037): consulta
 * `GET /api/audio-evidence?status=pending` a cada 10 s só enquanto houver pendências, avisa quando
 * algo termina e emite `updates` para a tela se atualizar. Iniciado pelo layout autenticado.
 */
@Injectable({ providedIn: 'root' })
export class AudioStatusPoller {
  private readonly api = inject(AudioEvidenceApi);
  private readonly notify = inject(NotificationService);

  readonly updates = new Subject<AudioUpdate>();
  private pendentes = new Map<string, AudioUpdate>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private ativo = false;
  private consultando = false;

  /** Liga e faz a primeira consulta (pendências de antes do login, ou de outra aba). */
  start(): void {
    if (this.ativo) return;
    this.ativo = true;
    void this.tick();
  }

  stop(): void {
    this.ativo = false;
    this.pendentes.clear();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Um envio, um reprocessamento ou um pedido de análise acabou de criar uma pendência. */
  acompanhar(a: AudioEvidence | AudioEvidenceListItem | AudioUpdate): void {
    const u = 'pending_analyses' in a && !('analyses' in a) ? (a as AudioUpdate) : paraUpdate(a as AudioEvidence);
    this.pendentes.set(u.id, u);
    if (this.ativo && !this.timer && !this.consultando) this.agendar();
  }

  /** Consulta uma vez (exposto para os testes). */
  async tick(): Promise<void> {
    if (!this.ativo || this.consultando) return;
    this.consultando = true;
    this.timer = null;
    try {
      const pagina = await firstValueFrom(this.api.list({ status: 'pending', perPage: 50 }));
      const agora = new Map(pagina.items.map((i) => [i.id, paraUpdate(i)]));
      for (const [id, u] of agora) {
        const antes = this.pendentes.get(id);
        if (!antes || mudou(antes, u)) this.updates.next(u);
        if (antes && antes.pending_analyses > u.pending_analyses) this.avisarAnalise(u);
      }
      // Saiu da lista de pendentes: terminou. Busca o estado final para avisar.
      for (const [id, antes] of this.pendentes) {
        if (agora.has(id)) continue;
        const final = await this.concluir(id, antes);
        // Criado depois da consulta (envio em paralelo): ainda pendente, continua acompanhado
        if (final && (isAudioPending(final.status) || final.pending_analyses > 0)) agora.set(id, final);
      }
      this.pendentes = agora;
    } catch {
      // Falha de rede: tenta de novo no próximo intervalo, sem avisar (é só acompanhamento)
    } finally {
      this.consultando = false;
      if (this.ativo && this.pendentes.size > 0) this.agendar();
    }
  }

  private async concluir(id: string, antes: AudioUpdate): Promise<AudioUpdate | null> {
    try {
      const final = paraUpdate(await firstValueFrom(this.api.get(id)));
      if (mudou(antes, final)) this.updates.next(final);
      if (antes.status !== final.status) this.avisarTranscricao(final);
      if (antes.pending_analyses > final.pending_analyses) this.avisarAnalise(final);
      return final;
    } catch {
      // Excluído enquanto processava: nada a avisar
      return null;
    }
  }

  private avisarTranscricao(u: AudioUpdate): void {
    if (u.status === 'pronto_para_revisao') this.notify.success(`"${u.original_name}" está pronto para revisão.`, 'Transcrição pronta');
    else if (u.status === 'sem_fala') this.notify.info(`Não identificamos fala em "${u.original_name}".`, 'Transcrição concluída');
    else if (u.status === 'falhou') this.notify.error(u.failure_message ?? `Não foi possível transcrever "${u.original_name}".`, 'Transcrição falhou');
  }

  private avisarAnalise(u: AudioUpdate): void {
    this.notify.info(`A análise de "${u.original_name}" terminou.`, 'Análise do áudio');
  }

  private agendar(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.tick(), AUDIO_POLL_INTERVAL_MS);
  }
}
