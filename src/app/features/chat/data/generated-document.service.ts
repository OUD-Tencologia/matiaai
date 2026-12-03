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

interface Envelope<T> {
  success: boolean;
  data: T;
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
    const a = this.document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    if (doc?.filename) a.download = doc.filename;
    this.document.body.appendChild(a);
    a.click();
    a.remove();
  }
}
