import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import {
  DocumentSuggestion,
  GenerateDocumentPayload,
  GenerateDocumentResult,
  GeneratedDocument,
  TemporaryUrl,
} from '@core/models';
import { saveFromUrl } from '@shared/utils/save-from-url';

interface Envelope<T> {
  success: boolean;
  data: T;
}

/** O que o chat precisa de um template do usuário para escolher o layout. */
export interface TemplateOption {
  id: string;
  name: string;
  is_default: boolean;
}

/** Documentos Word gerados a partir do chat (spec 001, contracts/api.md §4). */
@Injectable({ providedIn: 'root' })
export class GeneratedDocumentService {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly base = `${environment.apiUrl}/api/generated-documents`;

  /** Respostas candidatas, título sugerido, templates e preferências para a janela "Gerar Word". */
  suggestion(conversationId: string, messageId?: string | null): Observable<DocumentSuggestion> {
    let params = new HttpParams().set('conversation_id', conversationId);
    if (messageId) params = params.set('message_id', messageId);
    return this.http.get<Envelope<DocumentSuggestion>>(`${this.base}/suggestion`, { params }).pipe(map((r) => r.data));
  }

  /** Templates do usuário (GET /api/document-templates), para janelas que não usam a suggestion. */
  templates(): Observable<TemplateOption[]> {
    return this.http
      .get<Envelope<TemplateOption[]>>(`${environment.apiUrl}/api/document-templates`)
      .pipe(map((r) => r.data ?? []));
  }

  generate(payload: GenerateDocumentPayload): Observable<GenerateDocumentResult> {
    return this.http.post<Envelope<GenerateDocumentResult>>(this.base, payload).pipe(map((r) => r.data));
  }

  /** URL temporária nova (as antigas expiram em 15 minutos). */
  downloadUrl(documentId: string): Observable<TemporaryUrl> {
    return this.http.get<Envelope<TemporaryUrl>>(`${this.base}/${documentId}/download-url`).pipe(map((r) => r.data));
  }

  /** "Não perguntar novamente" ao gerar Word. */
  setSkipConfirmation(skip: boolean): Observable<{ skip_confirmation: boolean }> {
    return this.http
      .patch<Envelope<{ skip_confirmation: boolean }>>(`${environment.apiUrl}/api/profile/me/document-preferences`, {
        skip_confirmation: skip,
      })
      .pipe(map((r) => r.data));
  }

  /** Baixa o arquivo a partir de uma URL assinada (o MinIO já responde como anexo, com o nome certo). */
  saveFromUrl(url: string, doc?: Pick<GeneratedDocument, 'filename'>): void {
    saveFromUrl(this.document, url, doc?.filename);
  }
}
