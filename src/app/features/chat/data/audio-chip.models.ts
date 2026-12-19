import { AudioUpdate } from '@core/audio/audio-status-poller.service';
import { AudioIdenticalRef } from '@core/models';

/** Áudio exibido como chip na conversa (spec 007, T036): enviando, ou já registrado no backend. */
export interface AudioChipItem {
  /** identificador do chip na tela (o id do áudio, depois do envio) */
  localId: string;
  filename: string;
  /** estado no backend; null enquanto envia ou se o envio falhou */
  audio: AudioUpdate | null;
  /** progresso do envio (0–100); null fora do envio */
  uploadPct: number | null;
  erro?: string;
  /** o mesmo arquivo já existe em outra conversa (FR-006) */
  identicalTo?: AudioIdenticalRef;
}
