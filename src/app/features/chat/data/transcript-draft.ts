import { AudioSpeaker, AudioTranscript, SaveRevisionPayload, formatTimestamp, parseTimestamp } from '@core/models';

export interface DraftSegment {
  start_ms: number;
  end_ms: number | null;
  speaker_key: string;
  text: string;
  inaudible: boolean;
}

/** Limites do backend (audioEvidenceSchema: MAX_SEGMENT_TEXT, MAX_SPEAKER_NAME). */
export const MAX_SEGMENT_TEXT = 5000;
export const MAX_SPEAKER_NAME = 80;

/**
 * Rascunho da revisão da transcrição (spec 007, US3): editar, renomear falante, juntar e dividir
 * trechos e montar o corpo do PUT /:id/transcript. Imutável: cada operação devolve um rascunho novo.
 */
export class TranscriptDraft {
  private constructor(
    readonly baseRevision: number,
    readonly durationMs: number,
    readonly speakers: AudioSpeaker[],
    readonly segments: DraftSegment[],
  ) {}

  static from(t: AudioTranscript, durationMs: number): TranscriptDraft {
    return new TranscriptDraft(
      t.revision,
      durationMs,
      t.speakers.map((s) => ({ ...s })),
      t.segments.map((s) => ({ start_ms: s.start_ms, end_ms: s.end_ms, speaker_key: s.speaker_key, text: s.text, inaudible: s.inaudible })),
    );
  }

  private com(mudanca: { speakers?: AudioSpeaker[]; segments?: DraftSegment[]; baseRevision?: number }): TranscriptDraft {
    return new TranscriptDraft(mudanca.baseRevision ?? this.baseRevision, this.durationMs, mudanca.speakers ?? this.speakers, mudanca.segments ?? this.segments);
  }

  private trocar(i: number, parte: Partial<DraftSegment>): TranscriptDraft {
    return this.com({ segments: this.segments.map((s, j) => (j === i ? { ...s, ...parte } : s)) });
  }

  setText(i: number, text: string): TranscriptDraft {
    return this.trocar(i, { text });
  }

  toggleInaudible(i: number): TranscriptDraft {
    return this.trocar(i, { inaudible: !this.segments[i].inaudible });
  }

  setSpeaker(i: number, key: string): TranscriptDraft {
    return this.trocar(i, { speaker_key: key });
  }

  /** Muda o início do trecho a partir de "hh:mm:ss"; devolve null se o tempo for inválido. */
  setStart(i: number, label: string): TranscriptDraft | null {
    const ms = parseTimestamp(label);
    if (ms === null || ms > this.durationMs) return null;
    return this.trocar(i, { start_ms: ms });
  }

  /** Renomear vale para todos os trechos do falante (vazio volta ao rótulo automático). */
  renameSpeaker(key: string, name: string): TranscriptDraft {
    const nome = name.trim().slice(0, MAX_SPEAKER_NAME);
    return this.com({ speakers: this.speakers.map((s) => (s.key === key ? { ...s, display_name: nome || null } : s)) });
  }

  /** Junta o trecho com o próximo: o texto é concatenado e o fim passa a ser o do próximo. */
  mergeNext(i: number): TranscriptDraft {
    const a = this.segments[i];
    const b = this.segments[i + 1];
    if (!a || !b) return this;
    const text = [a.text.trim(), b.text.trim()].filter(Boolean).join(' ');
    const junto: DraftSegment = { ...a, text, end_ms: b.end_ms, inaudible: a.inaudible && b.inaudible && !text };
    return this.com({ segments: [...this.segments.slice(0, i), junto, ...this.segments.slice(i + 2)] });
  }

  /**
   * Divide o trecho no cursor. O novo trecho herda o início e o falante (o tempo é editável depois)
   * e fica com o fim original; o primeiro fica sem fim.
   */
  splitAt(i: number, cursor: number): TranscriptDraft {
    const s = this.segments[i];
    if (!s || cursor <= 0 || cursor >= s.text.length) return this;
    const primeiro: DraftSegment = { ...s, text: s.text.slice(0, cursor).trimEnd(), end_ms: null };
    const segundo: DraftSegment = { ...s, text: s.text.slice(cursor).trimStart() };
    return this.com({ segments: [...this.segments.slice(0, i), primeiro, segundo, ...this.segments.slice(i + 1)] });
  }

  withRevision(revision: number): TranscriptDraft {
    return this.com({ baseRevision: revision });
  }

  speakerName(key: string): string {
    const s = this.speakers.find((x) => x.key === key);
    return s?.display_name?.trim() || s?.auto_label || key;
  }

  label(i: number): string {
    return formatTimestamp(this.segments[i].start_ms);
  }

  /** Primeiro problema que o backend recusaria, em pt-BR (ou null). */
  validate(): string | null {
    let anterior = 0;
    for (const [i, s] of this.segments.entries()) {
      const n = i + 1;
      if (s.start_ms > this.durationMs) return `O trecho ${n} começa depois do fim do áudio.`;
      if (s.start_ms < anterior) return `O trecho ${n} começa antes do anterior. Ajuste a minutagem.`;
      if (s.end_ms !== null && s.end_ms <= s.start_ms) return `O fim do trecho ${n} precisa ser depois do início.`;
      if (!s.text.trim() && !s.inaudible) return `O trecho ${n} está vazio. Escreva o texto ou marque como inaudível.`;
      if (s.text.length > MAX_SEGMENT_TEXT) return `O trecho ${n} passa de ${MAX_SEGMENT_TEXT} caracteres.`;
      anterior = s.start_ms;
    }
    return null;
  }

  payload(completeReview: boolean): SaveRevisionPayload {
    return {
      base_revision: this.baseRevision,
      speakers: this.speakers.map((s) => ({ key: s.key, display_name: s.display_name?.trim() || null })),
      segments: this.segments.map((s) => ({
        start_ms: s.start_ms,
        end_ms: s.end_ms,
        speaker_key: s.speaker_key,
        text: s.text.trim(),
        inaudible: s.inaudible,
      })),
      complete_review: completeReview,
    };
  }
}
