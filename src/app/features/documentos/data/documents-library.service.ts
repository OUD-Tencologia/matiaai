import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, map, tap } from 'rxjs';
import { GeneratedDocType, GeneratedDocument, TemporaryUrl } from '@core/models';
import { saveFromUrl } from '@shared/utils/save-from-url';

/** Item de "Meus Documentos": o documento e o título da conversa de origem. */
export interface LibraryDocument extends GeneratedDocument {
  conversation_title: string | null;
}

export interface LibraryFilters {
  q?: string;
  legal_doc_type?: GeneratedDocType | null;
  /** AAAA-MM-DD (inclusive) */
  from?: string | null;
  /** AAAA-MM-DD (inclusive) */
  to?: string | null;
}

export interface LibraryPage {
  items: LibraryDocument[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface Envelope<T> {
  success: boolean;
  data: T;
  meta?: { page: number; limit: number; total: number; totalPages: number };
}

/** "Meus Documentos" (spec 001, US5; contracts/api.md §4). */
@Injectable({ providedIn: 'root' })
export class DocumentsLibraryService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly base = `${environment.apiUrl}/api/generated-documents`;

  list(filters: LibraryFilters, page = 1, limit = 20): Observable<LibraryPage> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    const q = filters.q?.trim();
    if (q) params = params.set('q', q);
    if (filters.legal_doc_type) params = params.set('legal_doc_type', filters.legal_doc_type);
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);
    return this.http.get<Envelope<LibraryDocument[]>>(this.base, { params }).pipe(
      map((r) => ({
        items: r.data ?? [],
        page: r.meta?.page ?? page,
        limit: r.meta?.limit ?? limit,
        total: r.meta?.total ?? r.data?.length ?? 0,
        totalPages: r.meta?.totalPages ?? 1,
      })),
    );
  }

  rename(id: string, title: string): Observable<GeneratedDocument> {
    return this.http.patch<Envelope<GeneratedDocument>>(`${this.base}/${id}`, { title }).pipe(map((r) => r.data));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Pede uma URL nova (as antigas expiram) e baixa com o nome atual do arquivo. */
  download(doc: Pick<GeneratedDocument, 'id' | 'filename'>): Observable<TemporaryUrl> {
    return this.http.get<Envelope<TemporaryUrl>>(`${this.base}/${doc.id}/download-url`).pipe(
      map((r) => r.data),
      tap((u) => saveFromUrl(this.document, u.url, doc.filename)),
    );
  }
}

/** Mensagem amigável para os erros de "Meus Documentos". */
export function libraryErrorMessage(err: unknown, padrao: string): string {
  const e = (err as { error?: { error?: { code?: string; message?: string } } })?.error?.error;
  if (e?.code === 'ERR_1000' && e.message) return e.message;
  if (e?.code === 'NOT_FOUND' || (err as { status?: number })?.status === 404) return 'Este documento não existe mais.';
  return padrao;
}

