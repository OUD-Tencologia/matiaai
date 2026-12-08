import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { IDEMPOTENCY_HEADER } from '@core/http/idempotency-key';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import {
  UploadDocumentResponse,
  AskDocumentResponse,
  AskDocumentDTO,
} from './document.models';

@Injectable({
  providedIn: 'root',
})
export class DocumentService {

  private readonly BASE_URL = `${environment.apiUrl}/api`;
  private http = inject(HttpClient);

  /**
   * Faz upload de um documento para o RAG
   * O arquivo é enviado como multipart/form-data
   * @param file Arquivo selecionado pelo usuário
   * @param conversationId Opcional: vincula a uma conversa existente
   */
  upload(file: File, conversationId?: string): Observable<UploadDocumentResponse> {
    const formData = new FormData();
    formData.append('file', file, file.name);

    // conversation_id vai na querystring
    let url = `${this.BASE_URL}/documents/upload`;
    if (conversationId) {
      url += `?conversation_id=${conversationId}`;
    }

    return this.http.post<UploadDocumentResponse>(url, formData);
  }

  /**
   * Faz uma pergunta sobre os documentos de uma conversa, como operação idempotente (spec 003):
   * reenvio do mesmo envio usa a mesma `idempotencyKey`. A tela trata os erros.
   */
  ask(pedido: {
    question: string;
    conversationId: string;
    idempotencyKey: string;
    style?: 'objetiva' | 'equilibrada' | 'detalhada' | 'didatica';
  }): Observable<AskDocumentResponse> {
    const payload: AskDocumentDTO = {
      question: pedido.question,
      conversation_id: pedido.conversationId,
      response_style: pedido.style ?? 'equilibrada',
    };

    return this.http
      .post<{ data: AskDocumentResponse }>(`${this.BASE_URL}/documents/ask`, payload, {
        headers: { [IDEMPOTENCY_HEADER]: pedido.idempotencyKey },
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((r) => r.data));
  }
}
