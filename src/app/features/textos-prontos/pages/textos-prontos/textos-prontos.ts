import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { AuthService } from '@core/auth/auth.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { SnippetContextService } from '@core/snippets/snippet-context.service';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { SnippetContext, applySnippetVariables } from '@shared/utils/snippet-variables';
import { SnippetAction, SnippetCard } from '../../components/snippet-card/snippet-card';
import { SnippetFormModal } from '../../components/snippet-form-modal/snippet-form-modal';
import { SnippetKind, TextSnippet } from '../../data/text-snippet.models';
import { TextSnippetService, snippetErrorMessage } from '../../data/text-snippet.service';

interface Grupo {
  categoria: string;
  itens: TextSnippet[];
}

/** "Textos Prontos": biblioteca pessoal + itens da plataforma, com busca e filtro (spec 001, US4). */
@Component({
  selector: 'app-textos-prontos',
  imports: [FormsModule, InputTextModule, SelectModule, Button, EmptyState, PageHeader, Skeleton, SnippetCard, SnippetFormModal],
  templateUrl: './textos-prontos.html',
  styleUrl: './textos-prontos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextosProntos implements OnInit {
  private readonly service = inject(TextSnippetService);
  private readonly contexto = inject(SnippetContextService);
  private readonly notify = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly itens = signal<TextSnippet[]>([]);
  readonly aba = signal<SnippetKind>('snippet');
  readonly busca = signal('');
  readonly categoria = signal<string | null>(null);
  readonly ocupado = signal<string | null>(null);
  readonly formAberto = signal(false);
  readonly editando = signal<TextSnippet | null>(null);
  private ctx: SnippetContext = {};

  readonly superAdmin = computed(() => this.auth.currentUser()?.role === 'SUPER-ADMIN');
  readonly daAba = computed(() => this.itens().filter((s) => s.kind === this.aba()));
  readonly contagem = computed(() => ({
    snippet: this.itens().filter((s) => s.kind === 'snippet').length,
    shortcut: this.itens().filter((s) => s.kind === 'shortcut').length,
  }));
  readonly categorias = computed(() => [...new Set(this.daAba().map((s) => s.category))].sort((a, b) => a.localeCompare(b, 'pt-BR')));
  readonly todasCategorias = computed(() => [...new Set(this.itens().map((s) => s.category))]);
  readonly opcoesCategoria = computed(() => this.categorias().map((c) => ({ label: c, value: c })));
  readonly filtrados = computed(() => {
    const termo = normalizar(this.busca());
    const cat = this.categoria();
    return this.daAba().filter(
      (s) => (!cat || s.category === cat) && (!termo || normalizar(s.title).includes(termo) || normalizar(s.content).includes(termo)),
    );
  });
  /** Agrupado por categoria, na ordem alfabética; dentro, meus primeiro e depois os da plataforma. */
  readonly grupos = computed<Grupo[]>(() => {
    const mapa = new Map<string, TextSnippet[]>();
    for (const s of this.filtrados()) mapa.set(s.category, [...(mapa.get(s.category) ?? []), s]);
    return [...mapa.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'pt-BR'))
      .map(([categoria, itens]) => ({
        categoria,
        itens: [...itens].sort((a, b) => Number(a.is_platform) - Number(b.is_platform) || a.sort_order - b.sort_order || a.title.localeCompare(b.title, 'pt-BR')),
      }));
  });

  ngOnInit(): void {
    this.carregar();
    this.contexto.load().subscribe((c) => (this.ctx = c));
  }

  carregar(): void {
    this.service.list().subscribe({
      next: (lista) => {
        this.itens.set(lista);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.notify.httpError(err, 'Não foi possível carregar os textos prontos.');
      },
    });
  }

  trocarAba(kind: SnippetKind): void {
    this.aba.set(kind);
    this.categoria.set(null);
  }

  podeEditar(s: TextSnippet): boolean {
    return !s.is_platform || this.superAdmin();
  }

  novo(): void {
    this.editando.set(null);
    this.formAberto.set(true);
  }

  aoSalvar(item: TextSnippet): void {
    this.itens.update((l) => (l.some((s) => s.id === item.id) ? l.map((s) => (s.id === item.id ? item : s)) : [...l, item]));
    if (item.kind !== this.aba()) this.trocarAba(item.kind);
  }

  async acao(s: TextSnippet, a: SnippetAction): Promise<void> {
    switch (a) {
      case 'copy':
        return this.copiar(s);
      case 'edit':
        this.editando.set(s);
        this.formAberto.set(true);
        return;
      case 'duplicate':
        return this.duplicar(s);
      case 'delete':
        return this.excluir(s);
    }
  }

  private async copiar(s: TextSnippet): Promise<void> {
    try {
      await navigator.clipboard.writeText(applySnippetVariables(s.content, this.ctx));
      this.notify.success('Cole onde quiser (Ctrl+V).', 'Texto copiado');
    } catch {
      this.notify.warn('Não foi possível copiar automaticamente. Abra o item e copie o texto.');
    }
  }

  private duplicar(s: TextSnippet): void {
    this.ocupado.set(s.id);
    this.service.duplicate(s.id).subscribe({
      next: (copia) => {
        this.ocupado.set(null);
        this.itens.update((l) => [...l, copia]);
        this.notify.success(`"${copia.title}" agora é seu e pode ser editado.`, 'Cópia criada');
        this.editando.set(copia);
        this.formAberto.set(true);
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, snippetErrorMessage(err, 'Não foi possível duplicar.'));
      },
    });
  }

  private async excluir(s: TextSnippet): Promise<void> {
    const alvo = s.is_platform ? `o item da plataforma "${s.title}" (some para todos os usuários)` : `"${s.title}"`;
    if (!(await this.confirm.confirmDelete(alvo))) return;
    this.ocupado.set(s.id);
    this.service.remove(s.id).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.itens.update((l) => l.filter((x) => x.id !== s.id));
        this.notify.success(`"${s.title}" foi excluído.`);
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, snippetErrorMessage(err, 'Não foi possível excluir.'));
      },
    });
  }
}

function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
