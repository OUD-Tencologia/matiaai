import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, catchError, map, of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { SnippetContext } from '@shared/utils/snippet-variables';

interface AssinaturaResumo {
  display_name: string;
  oab_number: string;
  oab_uf: string;
  city: string | null;
}

/**
 * Dados para as variáveis dos textos prontos ({nome}, {oab}, {cidade}), vindos de Minha Assinatura.
 * Sem assinatura, {nome} usa o nome do perfil e as outras ficam sem valor.
 * Usado pela página Textos Prontos e pelo chat (por isso fica em core).
 */
@Injectable({ providedIn: 'root' })
export class SnippetContextService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  load(): Observable<SnippetContext> {
    const nomePerfil = this.auth.currentUser()?.nome ?? null;
    return this.http.get<{ data: AssinaturaResumo | null }>(`${environment.apiUrl}/api/signature`).pipe(
      map(({ data: s }) =>
        s
          ? { nome: s.display_name, cidade: s.city, oab: `${s.oab_number}/${s.oab_uf}` }
          : { nome: nomePerfil },
      ),
      catchError(() => of({ nome: nomePerfil })),
    );
  }
}
