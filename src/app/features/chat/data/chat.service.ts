import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { IDEMPOTENCY_HEADER } from '@core/http/idempotency-key';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import { ChatResponse, AskQuestionDTO } from './chat.models';

@Injectable({
  providedIn: 'root',
})
export class ChatService {

  // URL base por variável de ambiente
  private readonly BASE_URL = `${environment.apiUrl}/api`;

  // Injectamos o HttpClient
  private http = inject(HttpClient);

  /**
   * Envia uma pergunta para o Matia Legal AI (RAG jurídico).
   * `idempotencyKey` identifica ESTE envio do usuário: um reenvio do mesmo envio usa a mesma chave,
   * e o backend devolve o mesmo resultado sem nova consulta nem nova cobrança (spec 003).
   * Sem aviso genérico: a tela trata cada erro (incerto, em andamento, recusa...).
   */
  ask(pedido: {
    question: string;
    idempotencyKey: string;
    conversationId?: string;
    style?: 'objetiva' | 'equilibrada' | 'detalhada';
    documentType?: string | null;
  }): Observable<ChatResponse> {
    const payload: AskQuestionDTO = {
      question: pedido.question,
      conversation_id: pedido.conversationId,
      response_style: pedido.style ?? 'equilibrada',
    };
    if (pedido.documentType) payload.document_type = pedido.documentType;

    return this.http.post<ChatResponse>(`${this.BASE_URL}/matia/ask`, payload, {
      headers: { [IDEMPOTENCY_HEADER]: pedido.idempotencyKey },
      context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
    });
  }

  /**
   * Transcreve uma pergunta falada (POST /chat/transcribe). Só devolve o texto: a pergunta
   * segue o fluxo normal quando o usuário a envia.
   */
  transcribe(audio: Blob): Observable<string> {
    const form = new FormData();
    const ext = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('ogg') ? 'ogg' : 'webm';
    form.append('file', audio, `pergunta.${ext}`);
    return this.http
      // O erro é explicado pela própria tela de voz (motivo vindo do servidor): sem aviso genérico
      .post<{ success: boolean; data: { text: string } }>(`${this.BASE_URL}/chat/transcribe`, form, {
        context: new HttpContext().set(SKIP_GLOBAL_ERROR, true),
      })
      .pipe(map((r) => r.data?.text ?? ''));
  }
}