import { Component, DestroyRef, Injector, OnInit, afterNextRender, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ChatService } from '../../data/chat.service';
import { DocumentService } from '../../data/document.service';
import { ConversationService } from '@core/conversations/conversation.service';
import { Conversation, ConversationMessage } from '@core/conversations/conversation.models';
import { ConfirmService } from '@core/confirm/confirm.service';
import { VoiceInputService } from '../../data/voice-input.service';
import { NotificationService } from '@core/notification/notification.service';
import { AuthService } from '@core/auth/auth.service';

import { ChatMessage, ChatResponse, ConsultaItem, PendingSend } from '../../data/chat.models';
import { newIdempotencyKey } from '@core/http/idempotency-key';
import { classificarFalha } from '../../data/rag-failure';
import { motivoRecusaArquivo } from '../../data/upload-rules';
import { avisoDaOperacao } from '../../data/restore-failures';
import { DocumentAttachment } from '../../data/document.models';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { ConversationList } from '../../components/conversation-list/conversation-list';
import { MessageList } from '../../components/message-list/message-list';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ChatComposer } from '../../components/chat-composer/chat-composer';
import { ChatEmptyState } from '../../components/chat-empty-state/chat-empty-state';
import { DocxGenerateDialog, mensagemDeErro } from '../../components/docx-generate-dialog/docx-generate-dialog';
import { GeneratedDocumentService } from '../../data/generated-document.service';
import { SnippetItem, SnippetLookupService } from '../../data/snippet-lookup.service';
import { ShortcutChips } from '../../components/shortcut-chips/shortcut-chips';
import { DocumentSuggestion, GenerateDocumentResult } from '@core/models';
import { HttpErrorResponse } from '@angular/common/http';
import { AudioStatusPoller, AudioUpdate } from '@core/audio/audio-status-poller.service';
import { AudioEvidenceListItem, isAudioFile } from '@core/models';
import { AudioEvidenceService, motivoRecusaAudio } from '../../data/audio-evidence.service';
import { AudioChipItem } from '../../data/audio-chip.models';
import { AudioPanel, AudioPanelRequest } from '../../components/audio-panel/audio-panel';
import { AudioTermsDialog } from '../../components/audio-terms-dialog/audio-terms-dialog';

const SAUDACOES = ['oi', 'olá', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'hey', 'hello', 'hi', 'tudo bem', 'tudo bom'];

const RESPOSTAS_PADRAO: Record<string, string> = {
  'bom dia': 'Bom dia! 😊 Sou a **MATIA**, sua assessora jurídica virtual especializada em legislação do Mato Grosso. Como posso ajudar você hoje?',
  'boa tarde': 'Boa tarde! 😊 Sou a **MATIA**, sua assessora jurídica virtual. Estou aqui para ajudar com suas dúvidas jurídicas. O que precisa?',
  'boa noite': 'Boa noite! 😊 Sou a **MATIA**, sua assessora jurídica virtual. Mesmo à noite, estou aqui para ajudar. O que precisa?',
  'default': 'Olá! 😊 Sou a **MATIA**, sua assessora jurídica virtual especializada em legislação do Mato Grosso e normas federais. Estou aqui para ajudar com:\n\n- Consultas sobre leis estaduais e federais\n- Esclarecimentos sobre normas vigentes\n- Interpretação de dispositivos legais\n- Pesquisa por área jurídica ou tema específico\n\n**Como posso ajudar você hoje?**',
};

const MENSAGENS_ESPERA = [
  'Consultando a base jurídica...',
  'Analisando a legislação...',
  'Buscando normas relevantes...',
  'Processando sua pergunta...',
  'Verificando a legislação vigente...',
];

/** Conversas por página no histórico e mensagens por página ao abrir uma conversa. */
const CONVERSAS_POR_PAGINA = 20;
const MENSAGENS_POR_PAGINA = 50;
/** Link de "Meus Documentos": quantas páginas antigas buscar atrás da mensagem de origem. */
const MAX_PAGINAS_BUSCA_MENSAGEM = 20;

/** Converte a mensagem salva no banco para a bolha do chat (com fontes e PDF, se houver). */
function paraMensagemDoChat(m: ConversationMessage): ChatMessage {
  return {
    id: m.id,
    role: m.role === 'user' ? 'user' : 'assistant',
    content: m.content,
    createdAt: new Date(m.created_at),
    sources: (m.metadata?.sources as ChatMessage['sources']) ?? undefined,
    pdf_url: m.pdf_url ?? null,
    legal_doc_type: m.metadata?.legal_doc_type ?? null,
    kind: m.metadata?.kind,
    documents: m.documents ?? [],
    validation_status: m.validation_status ?? null,
    risk_level: m.risk_level ?? null,
    audio_citations: m.metadata?.audio_citations ?? undefined,
  };
}

/** Item da lista de áudios (histórico) → chip. */
function chipDoAudio(a: AudioEvidenceListItem): AudioChipItem {
  return {
    localId: a.id,
    filename: a.original_name,
    uploadPct: null,
    audio: {
      id: a.id,
      original_name: a.original_name,
      status: a.status,
      status_label: a.status_label,
      conversation_id: a.conversation_id,
      progress: a.progress,
      failure_message: a.failure_message,
      pending_analyses: a.pending_analyses,
    },
  };
}

/** Mensagens salvas → bolhas, com o aviso de cada pergunta que não concluiu (spec 003). */
function paraBolhas(msgs: ConversationMessage[], conversationId: string): ChatMessage[] {
  return msgs.flatMap((m) => {
    const aviso = avisoDaOperacao(m, conversationId);
    return aviso ? [paraMensagemDoChat(m), aviso] : [paraMensagemDoChat(m)];
  });
}

/** Código de erro do backend ({ error: { code } }). */
function codigoDoErro(err: unknown): string | undefined {
  return (err as { error?: { error?: { code?: string } } })?.error?.error?.code;
}


/**
 * Chat — orquestrador (spec 002, T075): guarda o estado da conversa e fala com os serviços.
 * A apresentação fica em features/chat/components.
 */
@Component({
  selector: 'app-chat',
  imports: [AudioPanel, AudioTermsDialog, Button, Spinner, ConversationList, MessageList, ChatComposer, ChatEmptyState, DocxGenerateDialog, ShortcutChips],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat implements OnInit {
  private readonly chatService = inject(ChatService);
  private readonly documentService = inject(DocumentService);
  private readonly generatedDocuments = inject(GeneratedDocumentService);
  protected readonly snippets = inject(SnippetLookupService);
  private readonly conversationService = inject(ConversationService);
  private readonly notify = inject(NotificationService);
  private readonly confirmService = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly voice = inject(VoiceInputService);
  /** Usuário logado (avatar nas mensagens enviadas). */
  protected readonly usuario = inject(AuthService).currentUser;

  private readonly messageList = viewChild(MessageList);
  private readonly composer = viewChild(ChatComposer);
  private readonly injector = inject(Injector);

  readonly loading = signal(true);
  readonly chatIniciado = signal(false);
  readonly enviando = signal(false);
  readonly pergunta = signal('');
  readonly mensagens = signal<ChatMessage[]>([]);
  readonly mensagemEspera = signal(MENSAGENS_ESPERA[0]);
  private intervaloEspera: ReturnType<typeof setInterval> | null = null;

  readonly currentConversationId = signal<string | null>(null);

  // Gerar Word (spec 001)
  readonly janelaWordAberta = signal(false);
  readonly sugestaoWord = signal<DocumentSuggestion | null>(null);
  /** Pedido de Word sem peça na conversa: mostra os atalhos de peças acima do campo (FR-012). */
  readonly atalhosSemPeca = signal(false);
  /** Tipo de peça do último atalho usado: vai como dica ao RAG na próxima pergunta (US6). */
  readonly tipoDoAtalho = signal<string | null>(null);
  /** Mensagem com geração (ou carregamento da janela) em andamento */
  readonly gerandoWordPara = signal<string | null>(null);
  /** Mensagens antigas da conversa aberta que ainda não foram carregadas. */
  readonly mensagensAntigas = signal(0);
  readonly carregandoAnteriores = signal(false);
  private paginaMensagens = 1;

  // Histórico (gaveta)
  readonly sidebarAberta = signal(false);
  readonly conversas = signal<Conversation[]>([]);
  readonly totalConversas = signal(0);
  readonly carregandoConversas = signal(false);
  readonly carregandoMais = signal(false);
  readonly busca = signal('');
  readonly soFavoritas = signal(false);
  private paginaConversas = 1;

  /** Atalhos da tela inicial: as conversas mais recentes (as mesmas do menu lateral). */
  readonly recentes = computed<ConsultaItem[]>(() =>
    this.conversationService
      .recentes()
      .slice(0, 5)
      .map((c, i) => ({ id: i + 1, titulo: c.title, conversationId: c.id })),
  );

  constructor() {
    // Campo esvaziado pela pessoa: a dica do atalho não vale mais
    effect(() => {
      if (!this.pergunta().trim()) untracked(() => this.tipoDoAtalho.set(null));
    });
    // Busca/filtro do histórico: recarrega (com uma pequena espera enquanto digita)
    let espera: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      this.busca();
      this.soFavoritas();
      if (!untracked(() => this.sidebarAberta())) return;
      clearTimeout(espera);
      espera = setTimeout(() => this.carregarConversas(), 300);
    });
  }

  readonly documentosAnexados = signal<DocumentAttachment[]>([]);
  readonly uploadEmAndamento = signal(false);
  readonly isDragOver = signal(false);
  /** Spec 007: áudios de prova da conversa (chips) e o painel aberto */
  readonly audios = signal<AudioChipItem[]>([]);
  readonly painelAudio = signal<AudioPanelRequest | null>(null);
  private readonly audioFlow = inject(AudioEvidenceService);
  private readonly poller = inject(AudioStatusPoller);
  /** Envios de áudio um de cada vez (o primeiro de um chat novo cria a conversa) */
  private filaAudio: Promise<void> = Promise.resolve();

  /** Modo documental: um documento indexado ou a transcrição revisada de um áudio (spec 007, T055). */
  readonly temDocumentosCompletos = computed(
    () => this.documentosAnexados().some((d) => d.status === 'completo') || this.audios().some((a) => a.audio?.status === 'revisado'),
  );

  ngOnInit() {
    this.carregarDados();
    this.poller.updates.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((u) => this.atualizarAudio(u));
    // Recarrega a cada visita: itens criados em Textos Prontos aparecem no "/" e nos atalhos
    this.snippets.refresh();

    // Impede o navegador de abrir arquivos soltos fora da área do chat.
    const prevenir = (e: Event) => e.preventDefault();
    document.addEventListener('dragover', prevenir);
    document.addEventListener('drop', prevenir);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('dragover', prevenir);
      document.removeEventListener('drop', prevenir);
      this.pararMensagensEspera();
      this.voice.cancel();
    });

    // Atalhos vindos do menu lateral: ?c=<id> abre a conversa; ?historico=<texto> abre a busca.
    // "Meus Documentos": ?conversation=<id>&message=<id> abre a conversa e destaca a mensagem de origem.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const id = params.get('c') ?? params.get('conversation');
      const mensagem = params.get('message');
      const historico = params.get('historico');
      const audio = params.get('audio');
      if (id && mensagem) this.abrirConversaPorId(id, mensagem);
      else if (id && id !== this.currentConversationId()) this.abrirConversaPorId(id);
      // Spec 007: "Meus Documentos" → Áudios abre a conversa com o painel do áudio
      if (audio) this.painelAudio.set({ id: audio });
      if (historico !== null) {
        this.busca.set(historico);
        this.soFavoritas.set(false);
        this.abrirHistorico();
      }
      if (id || historico !== null) {
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
      }
    });
  }

  // ── CONVERSAS ──────────────────────────────────────
  carregarDados() {
    // As recentes vêm do serviço compartilhado com o menu lateral (ele já as carrega)
    this.loading.set(false);
  }

  toggleSidebar() {
    if (this.sidebarAberta()) this.sidebarAberta.set(false);
    else this.abrirHistorico();
  }

  private abrirHistorico() {
    this.sidebarAberta.set(true);
    this.carregarConversas();
  }

  /** Primeira página do histórico, com a busca e o filtro atuais. */
  carregarConversas() {
    this.carregandoConversas.set(true);
    this.paginaConversas = 1;
    this.conversationService
      .listMyConversations(1, CONVERSAS_POR_PAGINA, { q: this.busca(), favoritas: this.soFavoritas() })
      .subscribe({
        next: (res) => {
          this.conversas.set(res.data?.data || []);
          this.totalConversas.set(res.data?.total ?? 0);
          this.carregandoConversas.set(false);
        },
        error: (err: unknown) => {
          this.carregandoConversas.set(false);
          this.notify.httpError(err, 'Não foi possível carregar o histórico.');
        },
      });
  }

  carregarMaisConversas() {
    this.carregandoMais.set(true);
    const proxima = this.paginaConversas + 1;
    this.conversationService
      .listMyConversations(proxima, CONVERSAS_POR_PAGINA, { q: this.busca(), favoritas: this.soFavoritas() })
      .subscribe({
        next: (res) => {
          this.paginaConversas = proxima;
          const ids = new Set(this.conversas().map((c) => c.id));
          this.conversas.update((lista) => [...lista, ...(res.data?.data || []).filter((c) => !ids.has(c.id))]);
          this.totalConversas.set(res.data?.total ?? this.totalConversas());
          this.carregandoMais.set(false);
        },
        error: (err: unknown) => {
          this.carregandoMais.set(false);
          this.notify.httpError(err, 'Não foi possível carregar mais conversas.');
        },
      });
  }

  abrirConversa(conversa: Conversation) {
    this.abrirConversaPorId(conversa.id);
  }

  /**
   * Abre a conversa com as mensagens mais recentes; as antigas vêm por "Carregar mensagens anteriores".
   * Com `mensagemId`, carrega as anteriores até achar a mensagem e a destaca.
   */
  abrirConversaPorId(id: string, mensagemId?: string) {
    this.voice.cancel();
    this.loading.set(true);
    this.conversationService.getMessages(id, 1, MENSAGENS_POR_PAGINA).subscribe({
      next: (res) => {
        const dados = res.data;
        this.chatIniciado.set(true);
        this.currentConversationId.set(id);
        this.documentosAnexados.set([]);
        this.audios.set((dados?.audio_evidences ?? []).map(chipDoAudio));
        const salvas = dados?.messages || [];
        this.mensagens.set(paraBolhas(salvas, id));
        this.paginaMensagens = 1;
        this.mensagensAntigas.set(Math.max(0, (dados?.total ?? 0) - salvas.length));
        this.loading.set(false);
        this.sidebarAberta.set(false);
        if (mensagemId) this.irParaMensagem(mensagemId);
        else this.scrollParaBaixo();
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.notify.httpError(err, 'Não foi possível abrir a conversa.');
      },
    });
  }

  /** Rola até a mensagem e a destaca, buscando páginas antigas se ela ainda não foi carregada. */
  private irParaMensagem(mensagemId: string, paginasBuscadas = 0) {
    if (this.mensagens().some((m) => m.id === mensagemId)) {
      // A lista pode ainda não existir (vindo de outra tela): espera a renderização
      afterNextRender(() => this.messageList()?.scrollToMessage(mensagemId), { injector: this.injector });
      return;
    }
    if (this.mensagensAntigas() > 0 && paginasBuscadas < MAX_PAGINAS_BUSCA_MENSAGEM) {
      this.carregarMensagensAnteriores(() => this.irParaMensagem(mensagemId, paginasBuscadas + 1));
      return;
    }
    this.scrollParaBaixo();
    this.notify.info('A mensagem que deu origem ao documento não está mais na conversa.', 'Abrir conversa');
  }

  carregarMensagensAnteriores(depois?: () => void) {
    const id = this.currentConversationId();
    if (!id) return;
    this.carregandoAnteriores.set(true);
    const proxima = this.paginaMensagens + 1;
    this.conversationService.getMessages(id, proxima, MENSAGENS_POR_PAGINA).subscribe({
      next: (res) => {
        this.paginaMensagens = proxima;
        const salvas = res.data?.messages || [];
        const antigas = paraBolhas(salvas, id);
        this.messageList()?.keepPositionAfterPrepend();
        this.mensagens.update((lista) => [...antigas, ...lista]);
        this.mensagensAntigas.update((n) => Math.max(0, salvas.length ? n - salvas.length : 0));
        this.carregandoAnteriores.set(false);
        depois?.();
      },
      error: (err: unknown) => {
        this.carregandoAnteriores.set(false);
        this.notify.httpError(err, 'Não foi possível carregar as mensagens anteriores.');
      },
    });
  }

  alternarFavorita(conversa: Conversation) {
    const is_favorite = !conversa.is_favorite;
    // Otimista: atualiza já e desfaz se a API falhar
    const aplicar = (valor: boolean) =>
      this.conversas.update((lista) => lista.map((c) => (c.id === conversa.id ? { ...c, is_favorite: valor } : c)));
    aplicar(is_favorite);
    this.conversationService.update(conversa.id, { is_favorite }).subscribe({
      next: () => {
        if (this.soFavoritas() && !is_favorite) {
          this.conversas.update((lista) => lista.filter((c) => c.id !== conversa.id));
          this.totalConversas.update((n) => n - 1);
        }
      },
      error: (err: unknown) => {
        aplicar(!is_favorite);
        this.notify.httpError(err, 'Não foi possível atualizar o favorito.');
      },
    });
  }

  async excluirConversa(conversa: Conversation) {
    const ok = await this.confirmService.confirmDelete(`a conversa "${conversa.title}"`);
    if (!ok) return;
    this.conversationService.remove(conversa.id).subscribe({
      next: () => {
        this.conversas.update((lista) => lista.filter((c) => c.id !== conversa.id));
        this.totalConversas.update((n) => n - 1);
        if (this.currentConversationId() === conversa.id) this.novaConversa();
        this.notify.success('Conversa excluída.');
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível excluir a conversa.'),
    });
  }

  iniciarConsulta(item: ConsultaItem) {
    if (item.conversationId) {
      this.abrirConversaPorId(item.conversationId);
      return;
    }
    this.pergunta.set(item.titulo);
    this.enviarPergunta();
  }

  novaConversa() {
    this.voice.cancel();
    this.tipoDoAtalho.set(null);
    this.atalhosSemPeca.set(false);
    this.chatIniciado.set(false);
    this.mensagens.set([]);
    this.mensagensAntigas.set(0);
    this.pergunta.set('');
    this.currentConversationId.set(null);
    this.documentosAnexados.set([]);
    this.audios.set([]);
    this.painelAudio.set(null);
  }

  // ── DRAG AND DROP ──────────────────────────────────
  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
    for (const file of Array.from(event.dataTransfer?.files ?? [])) this.processarArquivo(file);
  }

  // ── DOCUMENTOS ─────────────────────────────────────
  /** Novo anexo: confere tamanho e tipo antes de enviar e gera a chave DESTE upload (spec 003). */
  processarArquivo(file: File) {
    if (isAudioFile(file)) {
      this.enviarAudio(file);
      return;
    }
    if (this.uploadEmAndamento()) {
      this.notify.warn(`Aguarde o envio em andamento para anexar "${file.name}".`, 'Arquivo não enviado');
      return;
    }
    const recusa = motivoRecusaArquivo(file);
    if (recusa) {
      this.notify.error(recusa, 'Arquivo não enviado');
      return;
    }
    const anexo: DocumentAttachment = {
      localId: newIdempotencyKey(),
      document_id: '',
      filename: file.name,
      status: 'enviando',
      idempotencyKey: newIdempotencyKey(),
      file,
    };
    this.documentosAnexados.update((docs) => [...docs, anexo]);
    this.enviarAnexo(anexo);
  }

  /** Envia (ou reenvia, com a MESMA chave) um anexo. Sem repetição automática. */
  enviarAnexo(anexo: DocumentAttachment) {
    if (!anexo.file || !anexo.idempotencyKey || this.uploadEmAndamento()) return;
    const atualizar = (mudanca: Partial<DocumentAttachment>) =>
      this.documentosAnexados.update((docs) => docs.map((d) => (d.localId === anexo.localId ? { ...d, ...mudanca } : d)));

    atualizar({ status: 'enviando', erro: undefined, podeTentarDeNovo: false });
    this.uploadEmAndamento.set(true);

    this.documentService.upload(anexo.file, anexo.idempotencyKey, this.currentConversationId() || undefined).subscribe({
      next: (data) => {
        atualizar({ document_id: data.document_id, filename: data.filename || anexo.filename, status: 'completo', file: undefined });
        if (!this.currentConversationId()) this.registrarConversa(data.conversation_id);
        this.uploadEmAndamento.set(false);
        this.chatIniciado.set(true);
        this.notify.success(`"${anexo.filename}" foi indexado com sucesso!`, 'Documento enviado');
      },
      error: (err: unknown) => {
        const falha = classificarFalha(err);
        const erro = falha.state === 'verificar'
          ? 'Não foi possível confirmar o envio. Tente de novo: o mesmo arquivo é conferido, sem duplicar.'
          : falha.message;
        atualizar({ status: 'erro', erro, podeTentarDeNovo: falha.state !== 'falhou' });
        this.uploadEmAndamento.set(false);
      },
    });
  }

  removerDocumento(doc: DocumentAttachment) {
    this.documentosAnexados.update((docs) => docs.filter((d) => d.localId !== doc.localId));
  }

  // ── ÁUDIO DE PROVA (spec 007) ──────────────────────
  /** Envia um áudio: chip com o progresso, termo/duplicata tratados pelo serviço, depois o poller acompanha. */
  enviarAudio(file: File) {
    const recusa = motivoRecusaAudio(file);
    if (recusa) {
      this.notify.error(recusa, 'Áudio não enviado');
      return;
    }
    const localId = newIdempotencyKey();
    this.audios.update((l) => [...l, { localId, filename: file.name, audio: null, uploadPct: 0 }]);
    const mudar = (m: Partial<AudioChipItem>) => this.audios.update((l) => l.map((a) => (a.localId === localId ? { ...a, ...m } : a)));
    const tirar = () => this.audios.update((l) => l.filter((a) => a.localId !== localId));

    this.filaAudio = this.filaAudio.then(async () => {
      const r = await this.audioFlow.enviar(file, this.currentConversationId(), (pct) => mudar({ uploadPct: pct }));
      if (r.kind === 'enviado') {
        const a = r.audio;
        tirar();
        // Já pode estar na lista (outra aba ou o poller): substitui
        this.audios.update((l) => [
          ...l.filter((x) => x.localId !== a.id),
          { ...chipDoAudio({ ...a, conversation_title: null, pending_analyses: 0 }), identicalTo: a.identical_to },
        ]);
        if (!this.currentConversationId()) this.registrarConversa(a.conversation_id);
        this.chatIniciado.set(true);
        this.poller.acompanhar(a);
        this.notify.success(`"${a.original_name}" foi enviado. A transcrição roda em segundo plano.`, 'Áudio enviado');
      } else if (r.kind === 'abrir_existente') {
        tirar();
        this.painelAudio.set({ id: r.audioId });
      } else if (r.kind === 'cancelado') {
        tirar();
      } else {
        mudar({ uploadPct: null, erro: r.message });
      }
    });
  }

  abrirAudio(item: AudioChipItem) {
    if (item.audio) this.painelAudio.set({ id: item.audio.id });
  }

  /** Clique numa citação de áudio de uma resposta: abre o painel e toca do ponto. */
  abrirCitacao(c: { audioId: string; atMs: number | null }) {
    this.painelAudio.set({ id: c.audioId, atMs: c.atMs });
  }

  descartarAudio(item: AudioChipItem) {
    this.audios.update((l) => l.filter((a) => a.localId !== item.localId));
  }

  audioExcluido(id: string) {
    this.audios.update((l) => l.filter((a) => a.audio?.id !== id));
  }

  /** Estado novo vindo do poller ou do painel: atualiza o chip, se o áudio for desta conversa. */
  atualizarAudio(u: AudioUpdate) {
    this.audios.update((l) => l.map((a) => (a.audio?.id === u.id ? { ...a, audio: u } : a)));
  }

  // ── RESPOSTAS PADRÃO ───────────────────────────────
  private ehSaudacao(texto: string): boolean {
    const normalizado = texto.toLowerCase().trim();
    return SAUDACOES.some((s) => normalizado === s || normalizado.startsWith(s + ' ') || normalizado.startsWith(s + '!'));
  }

  private obterRespostaPadrao(texto: string): string {
    const normalizado = texto.toLowerCase().trim();
    for (const [chave, resposta] of Object.entries(RESPOSTAS_PADRAO)) {
      if (normalizado.includes(chave)) return resposta;
    }
    return RESPOSTAS_PADRAO['default'];
  }

  // ── MENSAGENS DE ESPERA ROTATIVAS ──────────────────
  private iniciarMensagensEspera() {
    let i = 0;
    this.mensagemEspera.set(MENSAGENS_ESPERA[0]);
    this.intervaloEspera = setInterval(() => {
      i = (i + 1) % MENSAGENS_ESPERA.length;
      this.mensagemEspera.set(MENSAGENS_ESPERA[i]);
    }, 2000);
  }

  private pararMensagensEspera() {
    if (this.intervaloEspera) {
      clearInterval(this.intervaloEspera);
      this.intervaloEspera = null;
    }
  }

  // ── ENVIAR PERGUNTA ────────────────────────────────
  private adicionarMensagem(msg: ChatMessage) {
    this.mensagens.update((lista) => [...lista, msg]);
    this.scrollParaBaixo();
  }

  /** Encerra a espera e mostra a resposta (ou a mensagem de erro) da IA. */
  private responder(msg: ChatMessage) {
    this.pararMensagensEspera();
    this.enviando.set(false);
    this.adicionarMensagem(msg);
  }

  enviarPergunta() {
    const texto = this.pergunta().trim();
    if (!texto || this.enviando() || this.uploadEmAndamento()) return;

    this.chatIniciado.set(true);
    const tipoDoAtalho = this.tipoDoAtalho();
    this.tipoDoAtalho.set(null);
    this.pergunta.set('');
    this.atalhosSemPeca.set(false);
    this.adicionarMensagem({ role: 'user', content: texto, createdAt: new Date() });

    if (this.ehSaudacao(texto) && !this.temDocumentosCompletos()) {
      this.enviando.set(true);
      setTimeout(
        () => this.responder({ role: 'assistant', content: this.obterRespostaPadrao(texto), createdAt: new Date() }),
        600,
      );
      return;
    }

    // Uma chave por envio do usuário (spec 003): texto idêntico enviado de novo é outra pergunta
    const conversationId = this.currentConversationId() || undefined;
    this.executarEnvio({
      question: texto,
      idempotencyKey: newIdempotencyKey(),
      conversationId,
      documentType: tipoDoAtalho,
      documental: this.temDocumentosCompletos() && !!conversationId,
    });
  }

  /** "Tentar novamente" num aviso de falha: o mesmo envio, com a mesma chave (sem duplicar a pergunta). */
  reenviar(aviso: ChatMessage) {
    const envio = aviso.pendingSend;
    if (!envio || this.enviando()) return;
    this.mensagens.update((lista) => lista.filter((m) => m !== aviso));
    this.executarEnvio(envio);
  }

  /** Envia (ou reenvia) uma pergunta. Sem repetição automática: só o usuário decide reenviar. */
  private executarEnvio(envio: PendingSend) {
    this.enviando.set(true);
    this.iniciarMensagensEspera();

    if (envio.documental && envio.conversationId) {
      this.documentService
        .ask({ question: envio.question, conversationId: envio.conversationId, idempotencyKey: envio.idempotencyKey })
        .subscribe({
          next: (data) => {
            this.registrarConversa(data.conversation_id);
            this.responder({
              id: data.message_id,
              role: 'assistant',
              content: data.answer,
              sources: data.sources as ChatMessage['sources'],
              pdf_url: data.pdf_url,
              interaction_id: data.interaction_id,
              validation_status: data.validation_status,
              risk_level: data.risk_level,
              audio_citations: data.audio_citations,
              createdAt: new Date(),
            });
          },
          error: (err: unknown) => this.falhaNoEnvio(envio, err),
        });
      return;
    }

    this.chatService
      .ask({
        question: envio.question,
        idempotencyKey: envio.idempotencyKey,
        conversationId: envio.conversationId,
        documentType: envio.documentType,
      })
      .subscribe({
        next: (response: ChatResponse) => {
          this.registrarConversa(response.conversation_id);
          this.responder({
            id: response.message_id,
            role: 'assistant',
            content: response.answer,
            sources: response.sources,
            interaction_id: response.interaction_id,
            pdf_url: response.pdf_url,
            legal_doc_type: response.legal_doc_type ?? null,
            kind: response.kind,
            validation_status: response.validation_status ?? null,
            risk_level: response.risk_level ?? null,
            createdAt: new Date(),
          });
          this.tratarOfertaDeWord(response);
        },
        error: (err: unknown) => this.falhaNoEnvio(envio, err),
      });
  }

  /**
   * Falha de uma pergunta, tratada na própria conversa (sem aviso global e sem reenvio automático):
   * incerta → "Verificar novamente"; limite/indisponível → "Tentar novamente" após a espera;
   * definitiva → só a mensagem. Os botões reenviam o MESMO envio, com a mesma chave.
   */
  private falhaNoEnvio(envio: PendingSend, err: unknown) {
    const falha = classificarFalha(err);
    // Conversa nova criada no servidor antes da falha: a pergunta já está nela
    const conversa = (err as { error?: { error?: { details?: { operation?: { conversation_id?: string } } } } })?.error?.error?.details?.operation?.conversation_id;
    if (conversa && !this.currentConversationId()) this.registrarConversa(conversa);
    this.responder({
      role: 'assistant',
      content: falha.message,
      failure: falha,
      pendingSend: falha.state === 'falhou' ? undefined : envio,
      createdAt: new Date(),
    });
  }


  // ── GERAR WORD (spec 001) ──────────────────────────
  /** "Gerar Word" numa resposta: gera direto ("não perguntar novamente") ou abre a janela. */
  gerarWord(mensagem: { id?: string }) {
    const conversa = this.currentConversationId();
    if (!conversa || !mensagem.id || this.gerandoWordPara()) return;
    this.gerandoWordPara.set(mensagem.id);
    this.generatedDocuments.suggestion(conversa, mensagem.id).subscribe({
      next: (s) => {
        if (s.skip_confirmation) {
          this.generatedDocuments
            .generate({ conversation_id: conversa, message_id: s.selected_message_id, include_signature: s.has_signature })
            .subscribe({
              next: (res) => {
                this.gerandoWordPara.set(null);
                this.documentoGerado(res);
              },
              error: (err: unknown) => {
                this.gerandoWordPara.set(null);
                this.notify.httpError(err, mensagemDeErro(err), 'Não foi possível gerar o Word');
              },
            });
          return;
        }
        this.gerandoWordPara.set(null);
        this.sugestaoWord.set(s);
        this.janelaWordAberta.set(true);
      },
      error: (err: unknown) => {
        this.gerandoWordPara.set(null);
        if (codigoDoErro(err) === 'NO_DOCUMENT_CONTENT') this.atalhosSemPeca.set(true);
        this.notify.httpError(err, mensagemDeErro(err), 'Não foi possível gerar o Word');
      },
    });
  }

  /**
   * Atalho de peça: coloca o roteiro (variáveis preenchidas) no campo, sem enviar.
   * Se já houver texto, o roteiro entra depois dele.
   */
  usarAtalho(item: SnippetItem) {
    const roteiro = this.snippets.render(item);
    this.pergunta.update((atual) => (atual.trim() ? `${atual.trimEnd()}\n\n${roteiro}` : roteiro));
    this.lembrarAtalho(item);
    this.atalhosSemPeca.set(false);
    this.composer()?.focus();
  }

  /** Guarda o tipo de peça do atalho (chip ou "/") para a próxima pergunta. */
  lembrarAtalho(item: SnippetItem) {
    this.tipoDoAtalho.set(item.kind === 'shortcut' ? (item.legal_doc_type ?? null) : null);
  }

  /** Documento pronto: mostra o card na resposta de origem e inicia o download. */
  documentoGerado(res: GenerateDocumentResult) {
    const doc = res.document;
    this.mensagens.update((lista) =>
      lista.map((m) =>
        m.id && m.id === doc.source_message_id ? { ...m, documents: [...(m.documents ?? []), doc] } : m,
      ),
    );
    this.generatedDocuments.saveFromUrl(res.download_url, doc);
    this.notify.success(`"${doc.title}" foi gerado.`, 'Documento Word pronto');
  }

  /** Resposta do chat com pedido de Word: já gerado, abre a janela, ou só a orientação em texto. */
  private tratarOfertaDeWord(response: ChatResponse) {
    const oferta = response.document_offer;
    if (oferta?.requested && !oferta.source_message_id) this.atalhosSemPeca.set(true);
    if (!oferta?.requested || !oferta.source_message_id) return;
    if (oferta.document && oferta.download_url) {
      this.documentoGerado({ document: oferta.document, download_url: oferta.download_url });
      return;
    }
    this.gerarWord({ id: oferta.source_message_id });
  }

  // ── VOZ ────────────────────────────────────────────
  /**
   * Começa a pergunta por voz. Para sozinha no silêncio, no ✓ (concluir) ou no ✕ (cancelar);
   * o texto reconhecido vai para o campo, para revisar antes de enviar.
   */
  toggleVoz() {
    if (this.voice.status() === 'listening') {
      this.voice.stop();
      return;
    }
    this.voice.start({
      onResult: (texto) => {
        if (!texto) {
          this.notify.info('Não consegui entender. Tente falar de novo, mais perto do microfone.', 'Pergunta por voz');
          return;
        }
        this.pergunta.update((atual) => [atual.trim(), texto].filter(Boolean).join(' '));
        this.composer()?.focus();
      },
      onError: (mensagem) => this.notify.warn(mensagem, 'Pergunta por voz'),
    });
  }

  /** Guarda o ID da conversa e atualiza os atalhos do menu (nova conversa ou última atividade). */
  private registrarConversa(id?: string | null) {
    if (id) this.currentConversationId.set(id);
    this.conversationService.atualizarMenu();
  }

  private scrollParaBaixo() {
    // Depois da renderização: ao abrir uma conversa, a lista de mensagens ainda pode não existir
    afterNextRender(() => this.messageList()?.scrollToBottom(), { injector: this.injector });
  }
}
