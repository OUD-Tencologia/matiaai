import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { AudioEvidenceApi } from '@core/audio/audio-evidence-api.service';
import { AudioStatusPoller } from '@core/audio/audio-status-poller.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { serverMessage } from '@core/http/server-message';
import { AudioAnalysis, AudioAnalysisSummary, AudioEvidence } from '@core/models';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { firstValueFrom } from 'rxjs';

/** Limite do objetivo (audioEvidenceSchema: MAX_OBJECTIVE). */
export const MAX_OBJECTIVE = 1000;

/**
 * Análise jurídica do áudio (spec 007, T063): pedir (com objetivo opcional), acompanhar, ler as
 * seções, tocar os fatos pela minutagem e excluir. A IA não decide: o aviso fica em destaque.
 */
@Component({
  selector: 'app-audio-analysis',
  imports: [FormsModule, DatePipe, Badge, Button, Spinner],
  templateUrl: './audio-analysis.html',
  styleUrl: './audio-analysis.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AudioAnalysisPanel {
  private readonly api = inject(AudioEvidenceApi);
  private readonly poller = inject(AudioStatusPoller);
  private readonly confirm = inject(ConfirmService);

  readonly audio = input.required<AudioEvidence>();
  readonly seek = output<number>();

  protected readonly maxObjetivo = MAX_OBJECTIVE;
  protected readonly objetivo = signal('');
  protected readonly pedindo = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly analises = signal<AudioAnalysisSummary[]>([]);
  protected readonly aberta = signal<AudioAnalysis | null>(null);
  protected readonly carregando = signal<string | null>(null);

  constructor() {
    effect(() => {
      const a = this.audio();
      untracked(() => this.analises.set(a.analyses ?? []));
    });
    // O poller avisa quando uma análise termina: recarrega a lista (e a aberta, se era ela)
    this.poller.updates.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((u) => {
      if (u.id === this.audio().id) void this.recarregar();
    });
  }

  async recarregar(): Promise<void> {
    try {
      const lista = await firstValueFrom(this.api.listAnalyses(this.audio().id));
      this.analises.set(lista);
      const aberta = this.aberta();
      const atual = aberta && lista.find((x) => x.id === aberta.id);
      if (atual && atual.status !== aberta.status) await this.abrir(atual);
    } catch {
      // Mantém a lista atual; a próxima atualização tenta de novo
    }
  }

  async pedir(): Promise<void> {
    if (this.pedindo()) return;
    this.pedindo.set(true);
    this.erro.set(null);
    try {
      const nova = await firstValueFrom(this.api.requestAnalysis(this.audio().id, this.objetivo().trim() || null));
      this.analises.update((l) => [nova, ...l]);
      this.objetivo.set('');
      this.poller.acompanhar({ ...this.audio(), analyses: [nova, ...this.audio().analyses] });
    } catch (err) {
      this.erro.set(serverMessage(err) ?? 'Não foi possível pedir a análise. Tente de novo.');
    } finally {
      this.pedindo.set(false);
    }
  }

  async abrir(a: AudioAnalysisSummary): Promise<void> {
    if (a.status !== 'pronta' && a.status !== 'falhou') return;
    this.carregando.set(a.id);
    try {
      this.aberta.set(await firstValueFrom(this.api.getAnalysis(this.audio().id, a.id)));
    } catch {
      this.erro.set('Não foi possível abrir a análise.');
    } finally {
      this.carregando.set(null);
    }
  }

  protected fechar(): void {
    this.aberta.set(null);
  }

  protected async excluir(a: AudioAnalysisSummary): Promise<void> {
    if (!(await this.confirm.confirmDelete('esta análise'))) return;
    try {
      await firstValueFrom(this.api.removeAnalysis(this.audio().id, a.id));
      this.analises.update((l) => l.filter((x) => x.id !== a.id));
      if (this.aberta()?.id === a.id) this.aberta.set(null);
    } catch {
      this.erro.set('Não foi possível excluir a análise.');
    }
  }

  protected rotulo(a: AudioAnalysisSummary): string {
    return a.status === 'gerando' ? 'Gerando…' : a.status === 'pronta' ? 'Pronta' : 'Falhou';
  }

  protected severidade(a: AudioAnalysisSummary): 'info' | 'success' | 'danger' {
    return a.status === 'gerando' ? 'info' : a.status === 'pronta' ? 'success' : 'danger';
  }
}
