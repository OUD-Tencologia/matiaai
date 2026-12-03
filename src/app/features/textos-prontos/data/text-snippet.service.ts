import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import { SnippetFilter, TextSnippet, TextSnippetInput } from './text-snippet.models';

interface Envelope<T> {
  success: boolean;
  data: T;
}

/** /api/text-snippets — itens do usuário + plataforma. */
@Injectable({ providedIn: 'root' })
export class TextSnippetService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/text-snippets`;

  list(filtro: SnippetFilter = {}): Observable<TextSnippet[]> {
    let params = new HttpParams();
    for (const [k, v] of Object.entries(filtro)) {
      if (typeof v === 'string' && v.trim()) params = params.set(k, v.trim());
    }
    return this.http.get<Envelope<TextSnippet[]>>(this.base, { params }).pipe(map((r) => r.data ?? []));
  }

  categories(): Observable<string[]> {
    return this.http.get<Envelope<string[]>>(`${this.base}/categories`).pipe(map((r) => r.data ?? []));
  }

  /** `platform` = item da plataforma (só SUPER-ADMIN). */
  create(data: TextSnippetInput, scope: 'mine' | 'platform' = 'mine'): Observable<TextSnippet> {
    return this.http.post<Envelope<TextSnippet>>(this.base, { ...data, ...(scope === 'platform' ? { scope } : {}) }).pipe(map((r) => r.data));
  }

  update(id: string, data: Partial<TextSnippetInput>): Observable<TextSnippet> {
    return this.http.put<Envelope<TextSnippet>>(`${this.base}/${id}`, data).pipe(map((r) => r.data));
  }

  duplicate(id: string): Observable<TextSnippet> {
    return this.http.post<Envelope<TextSnippet>>(`${this.base}/${id}/duplicate`, {}).pipe(map((r) => r.data));
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}

/** Mensagem amigável para os erros dos textos prontos. */
export function snippetErrorMessage(err: unknown, fallback: string): string {
  const e = (err as { error?: { error?: { code?: string; message?: string } } })?.error?.error;
  switch (e?.code) {
    case 'SNIPPET_TITLE_TAKEN':
      return 'Você já tem um item com esse título. Escolha outro.';
    case 'ERR_3000': // FORBIDDEN
    case 'COMPANY_SUSPENDED':
    case 'ERR_1000':
      return e.message ?? fallback;
    default:
      return fallback;
  }
}
