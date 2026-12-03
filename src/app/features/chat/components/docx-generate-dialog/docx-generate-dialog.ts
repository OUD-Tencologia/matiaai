import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import {
  DocumentSuggestion,
  GENERATED_DOCUMENT_TITLE_MAX,
  GenerateDocumentResult,
  legalDocTypeLabel,
} from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { GeneratedDocumentService } from '../../data/generated-document.service';

/** Valor do seletor para o Modelo MATIA (o backend usa template_id: null). */
const MODELO_MATIA = '__matia__';

interface Opcao {
  label: string;
  value: string;
}

/**
 * Janela "Gerar Word" (spec 001, US1): resposta de origem, título editável, modelo,
 * assinatura e "não perguntar novamente". Recebe a sugestão já carregada pelo chat.
 */
@Component({
  selector: 'app-docx-generate-dialog',
  imports: [FormsModule, RouterLink, CheckboxModule, InputTextModule, SelectModule, Button, FormField, Modal],
  templateUrl: './docx-generate-dialog.html',
  styleUrl: './docx-generate-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocxGenerateDialog {
  private readonly service = inject(GeneratedDocumentService);
  private readonly notify = inject(NotificationService);

  readonly visible = model(false);
  readonly conversationId = input.required<string>();
  readonly suggestion = input<DocumentSuggestion | null>(null);

  readonly generated = output<GenerateDocumentResult>();

  protected readonly tituloMax = GENERATED_DOCUMENT_TITLE_MAX;
  protected readonly titulo = signal('');
  protected readonly mensagemId = signal<string>('');
  protected readonly template = signal<string>(MODELO_MATIA);
  protected readonly incluirAssinatura = signal(false);
  protected readonly naoPerguntar = signal(false);
  protected readonly gerando = signal(false);
  protected readonly carregandoTitulo = signal(false);
  /** O usuário mexeu no título: trocar a resposta não sobrescreve. */
  private tituloEditado = false;

  protected readonly temAssinatura = computed(() => !!this.suggestion()?.has_signature);

  protected readonly opcoesResposta = computed<Opcao[]>(() =>
    (this.suggestion()?.candidates ?? []).map((c, i) => ({
      value: c.message_id,
      label: `${i === 0 ? 'Última resposta' : `${i + 1}ª mais recente`}${c.legal_doc_type ? ` (${legalDocTypeLabel(c.legal_doc_type)})` : ''} — ${c.excerpt}`,
    })),
  );

  protected readonly opcoesTemplate = computed<Opcao[]>(() => [
    ...(this.suggestion()?.templates ?? []).map((t) => ({ value: t.id, label: t.is_default ? `${t.name} (padrão)` : t.name })),
    { value: MODELO_MATIA, label: 'Modelo MATIA' },
  ]);

  protected readonly tituloValido = computed(() => this.titulo().trim().length > 0);

  constructor() {
    // Nova sugestão (janela aberta): preenche o formulário
    effect(() => {
      const s = this.suggestion();
      if (!s) return;
      untracked(() => {
        this.titulo.set(s.suggested_title);
        this.mensagemId.set(s.selected_message_id);
        this.template.set(s.default_template_id ?? MODELO_MATIA);
        this.incluirAssinatura.set(s.has_signature);
        this.naoPerguntar.set(false);
        this.tituloEditado = false;
      });
    });
  }

  protected editarTitulo(valor: string): void {
    this.titulo.set(valor);
    this.tituloEditado = true;
  }

  /** Outra resposta escolhida: atualiza o título sugerido (se o usuário não o editou). */
  protected trocarResposta(id: string): void {
    this.mensagemId.set(id);
    if (this.tituloEditado) return;
    this.carregandoTitulo.set(true);
    this.service.suggestion(this.conversationId(), id).subscribe({
      next: (s) => {
        this.carregandoTitulo.set(false);
        if (!this.tituloEditado) this.titulo.set(s.suggested_title);
      },
      error: () => this.carregandoTitulo.set(false),
    });
  }

  gerar(): void {
    if (this.gerando() || !this.tituloValido()) return;
    this.gerando.set(true);
    const template = this.template();
    this.service
      .generate({
        conversation_id: this.conversationId(),
        message_id: this.mensagemId() || undefined,
        title: this.titulo().trim().slice(0, this.tituloMax),
        template_id: template === MODELO_MATIA ? null : template,
        include_signature: this.temAssinatura() && this.incluirAssinatura(),
      })
      .subscribe({
        next: (res) => {
          this.gerando.set(false);
          if (this.naoPerguntar()) this.service.setSkipConfirmation(true).subscribe({ error: () => undefined });
          this.visible.set(false);
          this.generated.emit(res);
        },
        error: (err: unknown) => {
          this.gerando.set(false);
          this.notify.httpError(err, mensagemDeErro(err), 'Não foi possível gerar o Word');
        },
      });
  }
}

/** Mensagem amigável para os códigos de erro do backend. */
export function mensagemDeErro(err: unknown): string {
  const corpo = (err as { error?: { error?: { code?: string; message?: string } } })?.error?.error;
  switch (corpo?.code) {
    case 'NO_DOCUMENT_CONTENT':
      return 'Esta conversa ainda não tem uma resposta para virar documento.';
    case 'TEMPLATE_CORRUPTED':
      return 'O modelo escolhido está com problema. Gere no Modelo MATIA ou envie o modelo de novo.';
    case 'COMPANY_SUSPENDED':
      return 'O acesso da sua empresa está suspenso.';
    default:
      return 'Tente novamente em alguns instantes.';
  }
}
