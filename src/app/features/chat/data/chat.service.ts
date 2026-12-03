import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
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
   * Envia uma pergunta para o Matia Legal AI (RAG Jurídico)
   * @param question Texto da pergunta
   * @param conversationId Opcional: ID da conversa atual para manter o contexto
   * @param style Opcional: Estilo da resposta
   */
  ask(
    question: string,
    conversationId?: string,
    style: 'objetiva' | 'equilibrada' | 'detalhada' = 'equilibrada',
    documentType?: string | null,
  ): Observable<ChatResponse> {

    // Montamos o payload seguindo o nosso DTO do Backend
    const payload: AskQuestionDTO = {
      question: question,
      conversation_id: conversationId,
      response_style: style
    };
    if (documentType) payload.document_type = documentType;

    return this.http.post<ChatResponse>(`${this.BASE_URL}/matia/ask`, payload);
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