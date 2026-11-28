import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '@env/environment';
import { Observable, map, tap } from 'rxjs';
import {
  ApiResponse,
  Conversation,
  ConversationFilters,
  ConversationListData,
  ConversationListResponse,
  ConversationMessagesResponse,
} from './conversation.models';

/** Quantas conversas aparecem em "Recentes" e "Favoritos" no menu lateral. */
const LIMITE_MENU = 6;

/**
 * Conversas do usuário logado. Fica em `core` porque é usado pelo chat e pelo menu lateral
 * (layout), que mostra as recentes e as favoritas.
 */
@Injectable({ providedIn: 'root' })
export class ConversationService {
  private readonly BASE_URL = `${environment.apiUrl}/api/conversations`;
  private readonly http = inject(HttpClient);

  /** Atalhos do menu lateral; atualizados por `atualizarMenu()` depois de cada mudança. */
  readonly recentes = signal<Conversation[]>([]);
  readonly favoritas = signal<Conversation[]>([]);

  listMyConversations(page = 1, limit = 20, filtros: ConversationFilters = {}): Observable<ConversationListResponse> {
    let params = new HttpParams().set('page', page).set('limit', limit);
    if (filtros.q?.trim()) params = params.set('q', filtros.q.trim());
    if (filtros.favoritas) params = params.set('favoritas', true);
    return this.http.get<ConversationListResponse>(`${this.BASE_URL}/me`, { params });
  }

  /** Página 1 = mensagens mais recentes; páginas seguintes = mais antigas (cada uma em ordem cronológica). */
  getMessages(conversationId: string, page = 1, limit = 50): Observable<ConversationMessagesResponse> {
    const params = new HttpParams().set('page', page).set('limit', limit);
    return this.http.get<ConversationMessagesResponse>(`${this.BASE_URL}/${conversationId}/messages`, { params });
  }

  /** Renomeia ou (des)favorita. O backend só aceita esses dois campos do dono. */
  update(id: string, patch: Partial<Pick<Conversation, 'title' | 'is_favorite'>>): Observable<Conversation> {
    return this.http
      .put<ApiResponse<Conversation>>(`${this.BASE_URL}/${id}`, patch)
      .pipe(map((r) => r.data), tap(() => this.atualizarMenu()));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<unknown>(`${this.BASE_URL}/${id}`).pipe(
      map(() => undefined),
      tap(() => this.atualizarMenu()),
    );
  }

  /** Recarrega os atalhos do menu lateral (recentes e favoritas). Erros são ignorados: é só atalho. */
  atualizarMenu(): void {
    const lista = (r: ConversationListResponse): Conversation[] => (r.data as ConversationListData)?.data ?? [];
    this.listMyConversations(1, LIMITE_MENU).subscribe({ next: (r) => this.recentes.set(lista(r)), error: () => {} });
    this.listMyConversations(1, LIMITE_MENU, { favoritas: true }).subscribe({
      next: (r) => this.favoritas.set(lista(r)),
      error: () => {},
    });
  }
}
