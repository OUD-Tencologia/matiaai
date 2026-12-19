import { DOCUMENT, DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AudioEvidenceApi } from '@core/audio/audio-evidence-api.service';
import { AudioStatusPoller, AudioUpdate } from '@core/audio/audio-status-poller.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { serverMessage } from '@core/http/server-message';
import {
  AudioEvidence,
  AudioTranscript,
  SaveRevisionResult,
  audioStatusSeverity,
  formatBytes,
  formatDuration,
  isAudioPending,
  speakerName,
} from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { saveFromUrl } from '@shared/utils/save-from-url';
import { DrawerModule } from 'primeng/drawer';
import { firstValueFrom } from 'rxjs';
import { AudioEvidenceService } from '../../data/audio-evidence.service';
import { AudioAnalysisPanel } from '../audio-analysis/audio-analysis';
import { DegravacaoDialog } from '../degravacao-dialog/degravacao-dialog';
import { TranscriptEditor } from '../transcript-editor/transcript-editor';

/** Pedido para abrir o painel: o áudio e, opcionalmente, o ponto para tocar (citações). */
export interface AudioPanelRequest {
  id: string;
  atMs?: number | null;
}

/**
 * Painel do áudio de prova (spec 007, T038/T044/T054/T059): status e falha, player que toca do
 * trecho clicado, integridade (hash, baixar original, excluir), revisão da transcrição, reprocessar,
 * degravação e análise.
 */
@Component({
  selector: 'app-audio-panel',
  imports: [DatePipe, DrawerModule, Badge, Button, Spinner, TranscriptEditor, AudioAnalysisPanel, DegravacaoDialog],
  templateUrl: './audio-panel.html',
  styleUrl: './audio-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AudioPanel {
  private readonly api = inject(AudioEvidenceApi);
  private readonly fluxo = inject(AudioEvidenceService);
  private readonly poller = inject(AudioStatusPoller);
  private readonly confirm = inject(ConfirmService);
  private readonly notify = inject(NotificationService);
  private readonly document = inject(DOCUMENT);
  private readonly player = viewChild<ElementRef<HTMLAudioElement>>('player');

  readonly request = input<AudioPanelRequest | null>(null);
  readonly closed = output<void>();
  /** Estado novo do áudio (os chips da conversa acompanham) */
  readonly changed = output<AudioUpdate>();
  readonly deleted = output<string>();

  protected readonly visivel = signal(false);
  protected readonly audio = signal<AudioEvidence | null>(null);
  protected readonly transcricao = signal<AudioTranscript | null>(null);
  protected readonly url = signal<string | null>(null);
  protected readonly carregando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly ocupado = signal<'retry' | 'excluir' | 'baixar' | null>(null);
  protected readonly degravacaoAberta = signal(false);
  protected readonly copiado = signal(false);
  private pendenteSeek: number | null = null;

  protected readonly severidade = computed(() => audioStatusSeverity(this.audio()?.status ?? 'na_fila'));
  protected readonly pendente = computed(() => isAudioPending(this.audio()?.status ?? 'na_fila'));
  protected readonly temTranscricao = computed(() => ['pronto_para_revisao', 'revisado'].includes(this.audio()?.status ?? ''));
  protected readonly revisado = computed(() => this.audio()?.status === 'revisado');
  protected readonly podeReprocessar = computed(() => !!this.audio() && !this.pendente());
  protected readonly progresso = computed(() => {
    const p = this.audio()?.progress;
    return p && p.windows > 1 ? `${p.window} de ${p.windows} partes` : null;
  });
  protected readonly duracao = formatDuration;
  protected readonly tamanho = formatBytes;
  protected readonly nomeFalante = speakerName;

  constructor() {
    effect(() => {
      const r = this.request();
      untracked(() => {
        if (!r) return;
        this.visivel.set(true);
        if (this.audio()?.id === r.id) {
          if (r.atMs != null) this.tocar(r.atMs);
          return;
        }
        this.pendenteSeek = r.atMs ?? null;
        void this.carregar(r.id);
      });
    });
    this.poller.updates.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((u) => {
      const atual = this.audio();
      if (atual && u.id === atual.id && u.status !== atual.status) void this.carregar(u.id, false);
      else if (atual && u.id === atual.id) this.audio.set({ ...atual, progress: u.progress });
    });
  }

  async carregar(id: string, limpar = true): Promise<void> {
    if (limpar) {
      this.audio.set(null);
      this.transcricao.set(null);
      this.url.set(null);
    }
    this.carregando.set(limpar);
    this.erro.set(null);
    try {
      const a = await firstValueFrom(this.api.get(id));
      this.audio.set(a);
      this.changed.emit(this.paraUpdate(a));
      if (!this.url()) void this.carregarUrl(a.id);
      if (['pronto_para_revisao', 'revisado'].includes(a.status)) {
        this.transcricao.set(await firstValueFrom(this.api.transcript(a.id, 'revised')));
      } else {
        this.transcricao.set(null);
      }
    } catch (err) {
      this.erro.set(serverMessage(err) ?? 'Não foi possível abrir o áudio.');
    } finally {
      this.carregando.set(false);
    }
  }

  private async carregarUrl(id: string): Promise<void> {
    try {
      this.url.set((await firstValueFrom(this.api.originalUrl(id))).url);
      if (this.pendenteSeek !== null) {
        const ms = this.pendenteSeek;
        this.pendenteSeek = null;
        setTimeout(() => this.tocar(ms));
      }
    } catch {
      // Sem o player; a transcrição continua disponível
    }
  }

  /** Toca a partir do ponto (a URL assinada é a mesma; só muda o tempo). */
  tocar(ms: number): void {
    const el = this.player()?.nativeElement;
    if (!el) {
      this.pendenteSeek = ms;
      return;
    }
    el.currentTime = ms / 1000;
    void el.play().catch(() => undefined);
  }

  /** A URL assinada vale 15 minutos: se o player falhar, pede outra. */
  protected aoFalharPlayer(): void {
    const a = this.audio();
    if (!a) return;
    this.url.set(null);
    void this.carregarUrl(a.id);
  }

  protected fechar(): void {
    this.player()?.nativeElement.pause();
    this.visivel.set(false);
    this.closed.emit();
  }

  protected async tentarDeNovo(): Promise<void> {
    const a = this.audio();
    if (!a || this.ocupado()) return;
    this.ocupado.set('retry');
    try {
      const novo = await this.fluxo.retry(a.id);
      if (novo) {
        this.poller.acompanhar(novo);
        await this.carregar(a.id, false);
        this.notify.info('A transcrição foi para a fila.', 'Reprocessar');
      }
    } catch (err) {
      this.notify.error(serverMessage(err) ?? 'Não foi possível reprocessar.', 'Reprocessar');
    } finally {
      this.ocupado.set(null);
    }
  }

  protected async copiarHash(): Promise<void> {
    const a = this.audio();
    if (!a) return;
    try {
      await navigator.clipboard.writeText(a.sha256);
      this.copiado.set(true);
      setTimeout(() => this.copiado.set(false), 2000);
    } catch {
      this.notify.warn('Não foi possível copiar. Selecione o hash e copie manualmente.');
    }
  }

  protected async baixarOriginal(): Promise<void> {
    const a = this.audio();
    if (!a || this.ocupado()) return;
    this.ocupado.set('baixar');
    try {
      const r = await firstValueFrom(this.api.originalUrl(a.id));
      saveFromUrl(this.document, r.url, a.original_name);
    } catch {
      this.notify.error('Não foi possível baixar o original.');
    } finally {
      this.ocupado.set(null);
    }
  }

  protected async excluir(): Promise<void> {
    const a = this.audio();
    if (!a || this.ocupado()) return;
    const ok = await this.confirm.confirm({
      title: 'Excluir áudio',
      message: `Excluir "${a.original_name}"? O arquivo original, as transcrições, as análises e a transcrição usada pelo chat serão apagados. Degravações já geradas continuam em Meus Documentos. Esta ação não pode ser desfeita.`,
      acceptLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    this.ocupado.set('excluir');
    try {
      await firstValueFrom(this.api.remove(a.id));
      this.notify.success('Áudio excluído.');
      this.deleted.emit(a.id);
      this.fechar();
    } catch {
      this.notify.error('Não foi possível excluir o áudio.');
    } finally {
      this.ocupado.set(null);
    }
  }

  protected async revisaoSalva(r: SaveRevisionResult): Promise<void> {
    const a = this.audio();
    if (!a) return;
    this.notify.success(r.status === 'revisado' ? 'Revisão concluída. O chat passa a usar esta transcrição.' : 'Revisão salva.', 'Transcrição');
    await this.carregar(a.id, false);
  }

  protected recarregarTranscricao(): void {
    const a = this.audio();
    if (a) void this.carregar(a.id, false);
  }

  private paraUpdate(a: AudioEvidence): AudioUpdate {
    return {
      id: a.id,
      original_name: a.original_name,
      status: a.status,
      status_label: a.status_label,
      conversation_id: a.conversation_id,
      progress: a.progress,
      failure_message: a.failure_message,
      pending_analyses: a.analyses.filter((x) => x.status === 'gerando').length,
    };
  }
}
