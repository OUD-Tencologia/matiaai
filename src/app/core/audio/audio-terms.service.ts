import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { AudioTerms } from '@core/models';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';

/** Texto do termo de uso de gravações (spec 007, FR-001a). A versão vigente vem do backend. */
export const AUDIO_TERMS_PARAGRAPHS: readonly string[] = [
  'Declaro que tenho legitimidade para usar esta gravação como prova, seja por ter participado da conversa, seja por autorização de quem participou, e que respondo pelo seu uso.',
  'Estou ciente de que o áudio será processado por um provedor de inteligência artificial externo para gerar a transcrição e as análises pedidas, e que o arquivo original fica guardado sem alteração, com registro de integridade (hash SHA-256).',
  'Sei que a transcrição automática pode ter erros e que devo revisá-la antes de usá-la. A análise da IA não substitui a minha avaliação profissional: quem decide sou eu.',
];

interface Envelope<T> {
  data: T;
}

/**
 * Termo de uso de áudio (spec 007, T034). `solicitarAceite()` abre o diálogo (renderizado pelo chat)
 * e resolve com true só depois do aceite registrado no backend; a recusa cancela o envio.
 */
@Injectable({ providedIn: 'root' })
export class AudioTermsService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/api/audio-evidence/terms`;

  /** Diálogo aberto: a versão a aceitar. */
  readonly pedido = signal<{ version: string } | null>(null);
  private resolver: ((aceito: boolean) => void) | null = null;

  terms(): Observable<AudioTerms> {
    return this.http
      .get<Envelope<AudioTerms>>(this.base, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((r) => r.data));
  }

  accept(version: string): Observable<{ accepted_at: string }> {
    return this.http
      .post<Envelope<{ accepted_at: string }>>(`${this.base}/accept`, { version }, { context: new HttpContext().set(SKIP_GLOBAL_ERROR, true) })
      .pipe(map((r) => r.data));
  }

  /** Abre o diálogo para a versão informada. Um pedido aberto é reaproveitado (vários arquivos). */
  solicitarAceite(version: string): Promise<boolean> {
    if (this.resolver) {
      const anterior = this.resolver;
      return new Promise((resolve) => {
        this.resolver = (ok) => {
          anterior(ok);
          resolve(ok);
        };
      });
    }
    this.pedido.set({ version });
    return new Promise((resolve) => (this.resolver = resolve));
  }

  /** Chamado pelo diálogo: true depois do aceite gravado; false na recusa ou ao fechar. */
  responder(aceito: boolean): void {
    const r = this.resolver;
    this.resolver = null;
    this.pedido.set(null);
    r?.(aceito);
  }
}
