import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { isAudioPending } from '@core/models';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { AudioChipItem } from '../../data/audio-chip.models';

/** Texto do estado do chip: envio, fila, progresso das janelas ou o rótulo do status. */
export function audioChipStatusText(item: AudioChipItem): string {
  if (item.erro) return item.erro;
  if (item.uploadPct !== null) return `Enviando… ${item.uploadPct}%`;
  const a = item.audio;
  if (!a) return '';
  if (a.status === 'transcrevendo' && a.progress?.windows && a.progress.windows > 1) {
    return `Transcrevendo… ${a.progress.window}/${a.progress.windows}`;
  }
  if (a.pending_analyses > 0 && !isAudioPending(a.status)) return 'Analisando…';
  // A transcrição revisada vira documento da conversa: as perguntas no chat passam a considerá-la
  if (a.status === 'revisado') return 'Transcrição de áudio · usada no chat';
  return a.status_label;
}

/** Chip de um áudio de prova na conversa; clicar abre o painel do áudio. */
@Component({
  selector: 'app-audio-chip',
  imports: [Button, Spinner],
  templateUrl: './audio-chip.html',
  styleUrl: './audio-chip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AudioChip {
  readonly item = input.required<AudioChipItem>();
  readonly open = output<AudioChipItem>();
  readonly dismiss = output<AudioChipItem>();

  protected readonly texto = computed(() => audioChipStatusText(this.item()));
  protected readonly ocupado = computed(() => {
    const i = this.item();
    return i.uploadPct !== null || (!!i.audio && (isAudioPending(i.audio.status) || i.audio.pending_analyses > 0));
  });
  protected readonly variante = computed(() => {
    const i = this.item();
    if (i.erro || i.audio?.status === 'falhou') return 'erro';
    if (i.audio?.status === 'revisado') return 'revisado';
    if (i.audio?.status === 'pronto_para_revisao') return 'revisar';
    if (i.audio?.status === 'sem_fala') return 'neutro';
    return 'andamento';
  });
}
