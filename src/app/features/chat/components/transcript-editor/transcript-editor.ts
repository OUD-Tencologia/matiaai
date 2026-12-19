import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AudioEvidenceApi, audioErrorCode } from '@core/audio/audio-evidence-api.service';
import { serverMessage } from '@core/http/server-message';
import { AudioEvidence, AudioTranscript, SaveRevisionResult, formatTimestamp } from '@core/models';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { firstValueFrom } from 'rxjs';
import { MAX_SPEAKER_NAME, TranscriptDraft } from '../../data/transcript-draft';

/**
 * Revisão da transcrição (spec 007, T053): editar o texto, marcar inaudível, renomear falante,
 * juntar e dividir trechos, ver a versão automática, "Salvar" e "Revisão concluída".
 */
@Component({
  selector: 'app-transcript-editor',
  imports: [FormsModule, Button, Spinner],
  templateUrl: './transcript-editor.html',
  styleUrl: './transcript-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TranscriptEditor {
  private readonly api = inject(AudioEvidenceApi);

  readonly audio = input.required<AudioEvidence>();
  readonly transcript = input.required<AudioTranscript>();
  /** Clique na minutagem: tocar o áudio do ponto */
  readonly seek = output<number>();
  readonly saved = output<SaveRevisionResult>();
  /** Conflito de revisão: a página recarrega a transcrição */
  readonly reload = output<void>();

  protected readonly draft = signal<TranscriptDraft | null>(null);
  protected readonly dirty = signal(false);
  protected readonly salvando = signal<'salvar' | 'concluir' | null>(null);
  protected readonly erro = signal<string | null>(null);
  protected readonly conflito = signal(false);
  protected readonly verAutomatica = signal(false);
  protected readonly automatica = signal<AudioTranscript | null>(null);
  protected readonly carregandoAutomatica = signal(false);
  protected readonly maxNome = MAX_SPEAKER_NAME;
  protected readonly ts = formatTimestamp;

  protected readonly revisado = computed(() => this.audio().status === 'revisado');
  protected readonly editavel = computed(() => ['pronto_para_revisao', 'revisado'].includes(this.audio().status));

  constructor() {
    // Transcrição nova (abriu, salvou ou recarregou): recomeça o rascunho
    effect(() => {
      const t = this.transcript();
      const duracao = this.audio().duration_ms;
      untracked(() => {
        this.draft.set(TranscriptDraft.from(t, duracao));
        this.dirty.set(false);
        this.conflito.set(false);
        this.erro.set(null);
      });
    });
  }

  private aplicar(novo: TranscriptDraft | null): void {
    if (!novo) return;
    this.draft.set(novo);
    this.dirty.set(true);
    this.erro.set(null);
  }

  protected texto(i: number, valor: string): void {
    this.aplicar(this.draft()!.setText(i, valor));
  }

  protected inaudivel(i: number): void {
    this.aplicar(this.draft()!.toggleInaudible(i));
  }

  protected falante(i: number, key: string): void {
    this.aplicar(this.draft()!.setSpeaker(i, key));
  }

  protected renomear(key: string, nome: string): void {
    this.aplicar(this.draft()!.renameSpeaker(key, nome));
  }

  protected inicio(i: number, label: string): void {
    const novo = this.draft()!.setStart(i, label);
    if (novo) this.aplicar(novo);
    else this.erro.set(`Minutagem inválida no trecho ${i + 1}. Use hh:mm:ss, dentro da duração do áudio.`);
  }

  protected juntar(i: number): void {
    this.aplicar(this.draft()!.mergeNext(i));
  }

  protected dividir(i: number, campo: HTMLTextAreaElement): void {
    const cursor = campo.selectionStart ?? 0;
    const novo = this.draft()!.splitAt(i, cursor);
    if (novo === this.draft()) {
      this.erro.set('Posicione o cursor no meio do texto do trecho para dividir.');
      return;
    }
    this.aplicar(novo);
  }

  protected async alternarAutomatica(): Promise<void> {
    const ligar = !this.verAutomatica();
    this.verAutomatica.set(ligar);
    if (!ligar || this.automatica()) return;
    this.carregandoAutomatica.set(true);
    try {
      this.automatica.set(await firstValueFrom(this.api.transcript(this.audio().id, 'automatic')));
    } catch {
      this.erro.set('Não foi possível carregar a versão automática.');
      this.verAutomatica.set(false);
    } finally {
      this.carregandoAutomatica.set(false);
    }
  }

  protected nomeAutomatico(key: string): string {
    const t = this.automatica();
    const s = t?.speakers.find((x) => x.key === key);
    return s?.display_name?.trim() || s?.auto_label || key;
  }

  async salvar(concluir: boolean): Promise<void> {
    const d = this.draft();
    if (!d || this.salvando()) return;
    const problema = d.validate();
    if (problema) {
      this.erro.set(problema);
      return;
    }
    this.salvando.set(concluir ? 'concluir' : 'salvar');
    this.erro.set(null);
    try {
      const r = await firstValueFrom(this.api.saveTranscript(this.audio().id, d.payload(concluir || this.revisado())));
      this.draft.set(d.withRevision(r.revision));
      this.dirty.set(false);
      this.saved.emit(r);
    } catch (err) {
      if (audioErrorCode(err) === 'REVISION_CONFLICT') this.conflito.set(true);
      else this.erro.set(serverMessage(err) ?? 'Não foi possível salvar a revisão. Tente de novo.');
    } finally {
      this.salvando.set(null);
    }
  }
}
