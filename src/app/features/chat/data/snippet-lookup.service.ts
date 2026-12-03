import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '@env/environment';
import { forkJoin } from 'rxjs';
import { SnippetContextService } from '@core/snippets/snippet-context.service';
import { SnippetContext, applySnippetVariables } from '@shared/utils/snippet-variables';

/** Item mínimo que o chat usa (textos prontos e atalhos; a gestão fica em Textos Prontos). */
export interface SnippetItem {
  id: string;
  kind: 'snippet' | 'shortcut';
  category: string;
  title: string;
  content: string;
  /** Tipo de peça do atalho (vai como dica ao perguntar) */
  legal_doc_type?: string | null;
  is_platform: boolean;
  sort_order: number;
}

const MAX_SUGESTOES = 8;

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * Leitura de textos prontos e atalhos para o chat ("/" e chips). Carrega uma vez por sessão do chat
 * (`ensureLoaded`), junto com os dados das variáveis; `refresh` recarrega.
 */
@Injectable({ providedIn: 'root' })
export class SnippetLookupService {
  private readonly http = inject(HttpClient);
  private readonly contexto = inject(SnippetContextService);

  private readonly itens = signal<SnippetItem[]>([]);
  private readonly ctx = signal<SnippetContext>({});
  readonly loaded = signal(false);
  private carregando = false;

  /** Atalhos de peças: os meus primeiro, depois os da plataforma na ordem definida. */
  readonly shortcuts = computed(() =>
    this.itens()
      .filter((s) => s.kind === 'shortcut')
      .sort((a, b) => Number(a.is_platform) - Number(b.is_platform) || a.sort_order - b.sort_order || a.title.localeCompare(b.title, 'pt-BR')),
  );

  ensureLoaded(): void {
    if (this.loaded() || this.carregando) return;
    this.refresh();
  }

  refresh(): void {
    this.carregando = true;
    forkJoin({
      itens: this.http.get<{ data: SnippetItem[] }>(`${environment.apiUrl}/api/text-snippets`),
      ctx: this.contexto.load(),
    }).subscribe({
      next: ({ itens, ctx }) => {
        this.itens.set(itens.data ?? []);
        this.ctx.set(ctx);
        this.loaded.set(true);
        this.carregando = false;
      },
      error: () => {
        // Sem textos o chat continua funcionando; tenta de novo na próxima vez
        this.carregando = false;
      },
    });
  }

  /**
   * Sugestões para "/termo": títulos que começam com o termo primeiro, depois os que o contêm
   * (no título ou na categoria). Textos prontos antes dos atalhos.
   */
  search(termo: string): SnippetItem[] {
    const t = normalizar(termo);
    const pontuar = (s: SnippetItem) => {
      const titulo = normalizar(s.title);
      if (!t) return 1;
      if (titulo.startsWith(t)) return 3;
      if (titulo.split(/\s+/).some((p) => p.startsWith(t))) return 2;
      if (titulo.includes(t) || normalizar(s.category).includes(t)) return 1;
      return 0;
    };
    return this.itens()
      .map((s) => ({ s, p: pontuar(s) }))
      .filter((x) => x.p > 0)
      .sort((a, b) => b.p - a.p || (a.s.kind === b.s.kind ? 0 : a.s.kind === 'snippet' ? -1 : 1) || a.s.title.localeCompare(b.s.title, 'pt-BR'))
      .slice(0, MAX_SUGESTOES)
      .map((x) => x.s);
  }

  /** Conteúdo pronto para inserir, com as variáveis preenchidas. */
  render(item: SnippetItem): string {
    return applySnippetVariables(item.content, this.ctx());
  }
}
