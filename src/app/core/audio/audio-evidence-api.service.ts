import { HttpClient, HttpContext, HttpEvent, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import {
  AudioAnalysis,
  AudioAnalysisSummary,
  AudioEvidence,
  AudioEvidenceListItem,
  AudioStatus,
  AudioTranscript,
  DegravacaoPayload,
  GenerateDocumentResult,
  SaveRevisionPayload,
  SaveRevisionResult,
  TranscriptVersion,
} from '@core/models';

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: { page?: number; limit?: number; total?: number; totalPages?: number };
}

export interface AudioListFilters {
  page?: number;
  perPage?: number;
  status?: AudioStatus | 'pending' | null;
  conversationId?: string | null;
  q?: string | null;
}

export interface AudioListPage {
  items: AudioEvidenceListItem[];
  total: number;
  page: number;
  totalPages: number;
}

export interface DegravacaoResult extends GenerateDocumentResult {
  used_default_layout: boolean;
}

/** Mesmo contexto das telas que tratam o erro sozinhas (sem a notificação global). */
const SEM_ERRO_GLOBAL = () => new HttpContext().set(SKIP_GLOBAL_ERROR, true);

/**
 * Chamadas HTTP de /api/audio-evidence (spec 007, contracts/api.md). Usado pelo chat, pelo poller
 * e por "Meus Documentos". As telas tratam os erros (nenhuma rota usa a notificação global).
 */
@Injectable({ providedIn: 'root' })
export class AudioEvidenceApi {
  private readonly http = inject(HttpClient);
  readonly base = `${environment.apiUrl}/api/audio-evidence`;

  /** Envio com eventos de progresso. Sem conversa, o backend cria uma (chat novo). */
  upload(file: File, conversationId: string | null, keepCopy = false): Observable<HttpEvent<Envelope<AudioEvidence>>> {
    const form = new FormData();
    form.append('file', file, file.name);
    let params = new HttpParams();
    if (conversationId) params = params.set('conversation_id', conversationId);
    if (keepCopy) params = params.set('duplicate_action', 'keep_copy');
    return this.http.post<Envelope<AudioEvidence>>(`${this.base}/`, form, {
      params,
      reportProgress: true,
      observe: 'events',
      context: SEM_ERRO_GLOBAL(),
    });
  }

  list(f: AudioListFilters = {}): Observable<AudioListPage> {
    let params = new HttpParams().set('page', f.page ?? 1).set('per_page', f.perPage ?? 20);
    if (f.status) params = params.set('status', f.status);
    if (f.conversationId) params = params.set('conversation_id', f.conversationId);
    if (f.q?.trim()) params = params.set('q', f.q.trim());
    return this.http.get<Envelope<AudioEvidenceListItem[]>>(`${this.base}/`, { params, context: SEM_ERRO_GLOBAL() }).pipe(
      map((r) => ({
        items: r.data ?? [],
        total: r.meta?.total ?? r.data?.length ?? 0,
        page: r.meta?.page ?? 1,
        totalPages: r.meta?.totalPages ?? 1,
      })),
    );
  }

  get(id: string): Observable<AudioEvidence> {
    return this.http.get<Envelope<AudioEvidence>>(`${this.base}/${id}`, { context: SEM_ERRO_GLOBAL() }).pipe(map((r) => r.data));
  }

  transcript(id: string, version: TranscriptVersion = 'revised'): Observable<AudioTranscript> {
    const params = new HttpParams().set('version', version);
    return this.http
      .get<Envelope<AudioTranscript>>(`${this.base}/${id}/transcript`, { params, context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  saveTranscript(id: string, payload: SaveRevisionPayload): Observable<SaveRevisionResult> {
    return this.http
      .put<Envelope<SaveRevisionResult>>(`${this.base}/${id}/transcript`, payload, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  /** `replaceRevised`: ausente = o backend pergunta (409 CONFIRM_REPLACE_REVISED) se já revisado. */
  retry(id: string, replaceRevised?: boolean): Observable<AudioEvidence> {
    const body = replaceRevised === undefined ? {} : { replace_revised: replaceRevised };
    return this.http.post<Envelope<AudioEvidence>>(`${this.base}/${id}/retry`, body, { context: SEM_ERRO_GLOBAL() }).pipe(map((r) => r.data));
  }

  originalUrl(id: string): Observable<{ url: string; expires_at: string; sha256: string }> {
    return this.http
      .get<Envelope<{ url: string; expires_at: string; sha256: string }>>(`${this.base}/${id}/original-url`, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<unknown>(`${this.base}/${id}`, { context: SEM_ERRO_GLOBAL() }).pipe(map(() => undefined));
  }

  degravacao(id: string, payload: DegravacaoPayload): Observable<DegravacaoResult> {
    return this.http
      .post<Envelope<DegravacaoResult>>(`${this.base}/${id}/degravacao`, payload, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  requestAnalysis(id: string, objective: string | null): Observable<AudioAnalysisSummary> {
    return this.http
      .post<Envelope<AudioAnalysisSummary>>(`${this.base}/${id}/analyses`, { objective }, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  listAnalyses(id: string): Observable<AudioAnalysisSummary[]> {
    return this.http
      .get<Envelope<AudioAnalysisSummary[]>>(`${this.base}/${id}/analyses`, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data ?? []));
  }

  getAnalysis(id: string, analysisId: string): Observable<AudioAnalysis> {
    return this.http
      .get<Envelope<AudioAnalysis>>(`${this.base}/${id}/analyses/${analysisId}`, { context: SEM_ERRO_GLOBAL() })
      .pipe(map((r) => r.data));
  }

  removeAnalysis(id: string, analysisId: string): Observable<void> {
    return this.http
      .delete<unknown>(`${this.base}/${id}/analyses/${analysisId}`, { context: SEM_ERRO_GLOBAL() })
      .pipe(map(() => undefined));
  }
}

/** Código de erro do backend ({ success:false, error: { code } }). */
export function audioErrorCode(err: unknown): string | undefined {
  return (err as { error?: { error?: { code?: string } } })?.error?.error?.code;
}

export function audioErrorDetails<T = Record<string, unknown>>(err: unknown): T | undefined {
  return (err as { error?: { error?: { details?: T } } })?.error?.error?.details;
}
