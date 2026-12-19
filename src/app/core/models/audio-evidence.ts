// Áudio de prova (spec 007, contracts/api.md). Fica em core/models porque é usado pelo chat e por
// "Meus Documentos".

export type AudioStatus = 'na_fila' | 'transcrevendo' | 'pronto_para_revisao' | 'revisado' | 'sem_fala' | 'falhou';

export const AUDIO_STATUS_LABELS: Record<AudioStatus, string> = {
  na_fila: 'Na fila',
  transcrevendo: 'Transcrevendo…',
  pronto_para_revisao: 'Pronto para revisão',
  revisado: 'Revisado',
  sem_fala: 'Sem fala identificada',
  falhou: 'Falhou',
};

/** Ainda processando: o poller acompanha esses. */
export const AUDIO_PENDING_STATUSES: readonly AudioStatus[] = ['na_fila', 'transcrevendo'];

export function isAudioPending(status: AudioStatus): boolean {
  return AUDIO_PENDING_STATUSES.includes(status);
}

export type AudioBadgeSeverity = 'success' | 'warn' | 'danger' | 'info' | 'neutral';

export function audioStatusSeverity(status: AudioStatus): AudioBadgeSeverity {
  switch (status) {
    case 'revisado':
      return 'success';
    case 'pronto_para_revisao':
      return 'warn';
    case 'falhou':
      return 'danger';
    case 'sem_fala':
      return 'neutral';
    default:
      return 'info';
  }
}

/** Extensões aceitas no anexo (FR-001); o backend confere o conteúdo de novo. */
export const AUDIO_EXTENSIONS = ['ogg', 'opus', 'oga', 'mp3', 'm4a', 'mp4', 'wav', 'webm'];
export const AUDIO_ACCEPT = AUDIO_EXTENSIONS.map((e) => `.${e}`).join(',');
/** 200 MB = 200.000.000 bytes, igual ao backend (AUDIO_MAX_BYTES). */
export const AUDIO_MAX_BYTES = 200_000_000;

export function isAudioFile(file: { name: string; type: string }): boolean {
  if (file.type.startsWith('audio/') || file.type === 'video/webm') return true;
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  return AUDIO_EXTENSIONS.includes(ext);
}

export interface AudioProgress {
  window: number;
  windows: number;
}

export interface AudioTerms {
  current_version: string;
  accepted: boolean;
  accepted_at: string | null;
}

export interface AudioIdenticalRef {
  audio_id: string;
  original_name: string;
  conversation_id: string;
}

export interface AudioEvidenceListItem {
  id: string;
  original_name: string;
  duration_ms: number;
  size_bytes: number;
  status: AudioStatus;
  status_label: string;
  conversation_id: string;
  conversation_title: string | null;
  created_at: string;
  progress: AudioProgress | null;
  failure_message: string | null;
  pending_analyses: number;
}

export interface AudioSpeaker {
  key: string;
  auto_label: string;
  display_name: string | null;
}

export type AnalysisStatus = 'gerando' | 'pronta' | 'falhou';

export interface AudioAnalysisSummary {
  id: string;
  objective: string | null;
  status: AnalysisStatus;
  created_at: string;
  completed_at: string | null;
  based_on_revision: number;
}

export interface AnalysisFact {
  text: string;
  timestamp_ms: number | null;
  timestamp_label: string | null;
  confirmed: boolean;
}

export interface AnalysisResult {
  summary: string;
  facts: AnalysisFact[];
  legal_basis: string | null;
  legal_basis_insufficient: boolean;
  attention_points: string[];
  next_steps: string[];
  disclaimer: string;
}

export interface AudioAnalysis extends AudioAnalysisSummary {
  result: AnalysisResult | null;
  failure_message: string | null;
}

export interface AudioEvidence {
  id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  duration_ms: number;
  sha256: string;
  status: AudioStatus;
  status_label: string;
  failure_reason: string | null;
  failure_message: string | null;
  detected_language: string | null;
  diarization: boolean | null;
  transcribed_by: string | null;
  conversation_id: string;
  created_at: string;
  uploaded_by: { id: string; name: string | null };
  review_completed_at: string | null;
  last_reviewed_at: string | null;
  reviewed_by: { id: string; name: string | null } | null;
  speakers: AudioSpeaker[];
  revised_revision: number | null;
  progress: AudioProgress | null;
  analyses: AudioAnalysisSummary[];
  identical_to?: AudioIdenticalRef;
}

export interface AudioSegment {
  position: number;
  start_ms: number;
  end_ms: number | null;
  label: string;
  speaker_key: string;
  text: string;
  inaudible: boolean;
}

export type TranscriptVersion = 'automatic' | 'revised';

export interface AudioTranscript {
  version: TranscriptVersion;
  revision: number;
  speakers: AudioSpeaker[];
  segments: AudioSegment[];
}

export interface SaveRevisionPayload {
  base_revision: number;
  speakers: Array<{ key: string; display_name: string | null }>;
  segments: Array<{ start_ms: number; end_ms: number | null; speaker_key: string; text: string; inaudible: boolean }>;
  complete_review: boolean;
}

export interface SaveRevisionResult {
  revision: number;
  status: AudioStatus;
  reindex_queued: boolean;
}

export interface DegravacaoPayload {
  template_id?: string | null;
  include_signature?: boolean;
  title?: string | null;
}

/** Citação de áudio numa resposta do chat documental (spec 007, US6). */
export interface AudioCitation {
  audio_id: string;
  original_name: string;
  label: string;
  text: string;
  corrected: boolean;
}

/** Nome exibido do falante: o renomeado ou "Falante 1". */
export function speakerName(speakers: AudioSpeaker[], key: string): string {
  const s = speakers.find((x) => x.key === key);
  return s?.display_name?.trim() || s?.auto_label || key;
}

/** ms → "hh:mm:ss". */
export function formatTimestamp(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

/** "hh:mm:ss" ou "mm:ss" → ms (null se inválido). */
export function parseTimestamp(label: string): number | null {
  const partes = label.trim().split(':');
  if (partes.length < 2 || partes.length > 3 || partes.some((p) => !/^\d{1,2}$/.test(p))) return null;
  const [h, m, s] = partes.length === 3 ? partes.map(Number) : [0, ...partes.map(Number)];
  if (m > 59 || s > 59) return null;
  return ((h * 60 + m) * 60 + s) * 1000;
}

/** Duração legível: "1 h 05 min", "3 min 12 s", "45 s". */
export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m) return `${m} min ${String(s).padStart(2, '0')} s`;
  return `${s} s`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
