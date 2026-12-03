import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, input, model, output, signal, untracked, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { LEGAL_DOC_TYPE_LABELS, LegalDocType } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { SNIPPET_VARIABLES } from '@shared/utils/snippet-variables';
import { CATEGORY_SUGGESTIONS, KIND_LABELS, SNIPPET_LIMITS, SnippetKind, TextSnippet } from '../../data/text-snippet.models';
import { TextSnippetService, snippetErrorMessage } from '../../data/text-snippet.service';

const VARIAVEIS_DESC: Record<(typeof SNIPPET_VARIABLES)[number], string> = {
  data: 'data de hoje',
  cidade: 'sua cidade',
  nome: 'seu nome',
  oab: 'nº da OAB/UF',
};

/** Criar ou editar um texto pronto / atalho de peça. */
@Component({
  selector: 'app-snippet-form-modal',
  imports: [FormsModule, CheckboxModule, InputTextModule, SelectModule, TextareaModule, Button, FormField, Modal],
  templateUrl: './snippet-form-modal.html',
  styleUrl: './snippet-form-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SnippetFormModal {
  private readonly service = inject(TextSnippetService);
  private readonly notify = inject(NotificationService);
  private readonly conteudoEl = viewChild<ElementRef<HTMLTextAreaElement>>('conteudoArea');

  readonly visible = model(false);
  /** Item em edição; null = novo. */
  readonly snippet = input<TextSnippet | null>(null);
  /** Tipo do item novo. */
  readonly kind = input<SnippetKind>('snippet');
  readonly categories = input<string[]>([]);
  /** SUPER-ADMIN pode criar itens da plataforma. */
  readonly superAdmin = input(false);
  readonly saved = output<TextSnippet>();

  protected readonly limits = SNIPPET_LIMITS;
  protected readonly variaveis = SNIPPET_VARIABLES.map((v) => ({ v, desc: VARIAVEIS_DESC[v] }));
  protected readonly tiposPeca = (Object.keys(LEGAL_DOC_TYPE_LABELS) as LegalDocType[])
    .filter((t) => t !== 'outro')
    .map((t) => ({ label: LEGAL_DOC_TYPE_LABELS[t], value: t }));

  readonly titulo = signal('');
  readonly categoria = signal('');
  readonly conteudo = signal('');
  readonly tipoPeca = signal<LegalDocType | null>(null);
  readonly tipo = signal<SnippetKind>('snippet');
  readonly plataforma = signal(false);
  readonly salvando = signal(false);
  readonly tentou = signal(false);
  private inicial = '';

  readonly editando = computed(() => !!this.snippet());
  readonly tituloModal = computed(() => `${this.editando() ? 'Editar' : 'Novo'} ${KIND_LABELS[this.tipo()].toLowerCase()}`);
  readonly sugestoesCategoria = computed(() => [...new Set([...this.categories(), ...CATEGORY_SUGGESTIONS])]);
  readonly erros = computed(() => {
    const e: Record<string, string> = {};
    if (!this.titulo().trim()) e['titulo'] = 'Informe o título.';
    if (!this.categoria().trim()) e['categoria'] = 'Informe a categoria.';
    if (!this.conteudo().trim()) e['conteudo'] = 'Escreva o conteúdo.';
    else if (this.conteudo().length > SNIPPET_LIMITS.content) e['conteudo'] = `Máximo de ${SNIPPET_LIMITS.content.toLocaleString('pt-BR')} caracteres.`;
    return e;
  });
  readonly valido = computed(() => !Object.keys(this.erros()).length);
  readonly sujo = computed(() => this.estado() !== this.inicial);

  constructor() {
    // Ao abrir, preenche com o item em edição (ou vazio)
    effect(() => {
      if (!this.visible()) return;
      const s = this.snippet();
      const kind = this.kind();
      untracked(() => {
        this.tipo.set(s?.kind ?? kind);
        this.titulo.set(s?.title ?? '');
        this.categoria.set(s?.category ?? (kind === 'shortcut' ? 'Peças' : ''));
        this.conteudo.set(s?.content ?? '');
        this.tipoPeca.set(s?.legal_doc_type ?? null);
        this.plataforma.set(false);
        this.tentou.set(false);
        this.inicial = this.estado();
      });
    });
  }

  private estado(): string {
    return JSON.stringify([this.titulo(), this.categoria(), this.conteudo(), this.tipoPeca()]);
  }

  /** Insere a variável na posição do cursor do conteúdo. */
  protected inserirVariavel(v: string): void {
    const el = this.conteudoEl()?.nativeElement;
    const marca = `{${v}}`;
    const texto = this.conteudo();
    const ini = el?.selectionStart ?? texto.length;
    const fim = el?.selectionEnd ?? texto.length;
    this.conteudo.set(texto.slice(0, ini) + marca + texto.slice(fim));
    if (el) {
      setTimeout(() => {
        el.focus();
        el.setSelectionRange(ini + marca.length, ini + marca.length);
      });
    }
  }

  salvar(): void {
    this.tentou.set(true);
    if (!this.valido() || this.salvando()) return;
    this.salvando.set(true);
    const dados = {
      kind: this.tipo(),
      title: this.titulo().trim(),
      category: this.categoria().trim(),
      content: this.conteudo(),
      legal_doc_type: this.tipo() === 'shortcut' ? this.tipoPeca() : null,
    };
    const s = this.snippet();
    const op = s ? this.service.update(s.id, dados) : this.service.create(dados, this.superAdmin() && this.plataforma() ? 'platform' : 'mine');
    op.subscribe({
      next: (item) => {
        this.salvando.set(false);
        this.inicial = this.estado();
        this.notify.success(`"${item.title}" foi salvo.`, s ? 'Alterações salvas' : 'Item criado');
        this.saved.emit(item);
        this.visible.set(false);
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        this.notify.httpError(err, snippetErrorMessage(err, 'Não foi possível salvar.'), 'Não salvo');
      },
    });
  }
}
