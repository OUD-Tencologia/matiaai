import { Component, DestroyRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { ChatService } from '../../data/chat.service';
import { DocumentService } from '../../data/document.service';
import { ConversationService } from '../../data/conversation.service';
import { AudioRecordingService } from '../../data/audio-recording.service';
import { NotificationService } from '@core/notification/notification.service';
import { AuthService } from '@core/auth/auth.service';

import { ChatMessage, ChatResponse, ConsultaItem } from '../../data/chat.models';
import { DocumentAttachment } from '../../data/document.models';
import { Conversation } from '../../data/conversation.models';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { ConversationList } from '../../components/conversation-list/conversation-list';
import { MessageList } from '../../components/message-list/message-list';
import { ChatComposer } from '../../components/chat-composer/chat-composer';
import { ChatEmptyState } from '../../components/chat-empty-state/chat-empty-state';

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

const TIPOS_PERMITIDOS = ['application/pdf', 'text/plain', 'image/png', 'image/jpeg'];
const TAMANHO_MAXIMO = 50 * 1024 * 1024; // 50 MB

/**
 * Chat — orquestrador (spec 002, T075): guarda o estado da conversa e fala com os serviços.
 * A apresentação fica em features/chat/components.
 */
@Component({
  selector: 'app-chat',
  imports: [Button, Spinner, ConversationList, MessageList, ChatComposer, ChatEmptyState],
  templateUrl: './chat.html',
  styleUrl: './chat.scss',
})
export class Chat implements OnInit {
  private readonly chatService = inject(ChatService);
  private readonly documentService = inject(DocumentService);
  private readonly conversationService = inject(ConversationService);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly audioService = inject(AudioRecordingService);
  /** Usuário logado (avatar nas mensagens enviadas). */
  protected readonly usuario = inject(AuthService).currentUser;

  private readonly messageList = viewChild(MessageList);

  readonly loading = signal(true);
  readonly chatIniciado = signal(false);
  readonly enviando = signal(false);
  readonly pergunta = signal('');
  readonly mensagens = signal<ChatMessage[]>([]);
  readonly mensagemEspera = signal(MENSAGENS_ESPERA[0]);
  private intervaloEspera: ReturnType<typeof setInterval> | null = null;

  readonly currentConversationId = signal<string | null>(null);
  readonly sidebarAberta = signal(false);
  readonly conversas = signal<Conversation[]>([]);
  readonly carregandoConversas = signal(false);
  readonly recentes = signal<ConsultaItem[]>([]);

  readonly documentosAnexados = signal<DocumentAttachment[]>([]);
  readonly uploadEmAndamento = signal(false);
  readonly isDragOver = signal(false);
  readonly temDocumentosCompletos = computed(() =>
    this.documentosAnexados().some((d) => d.status === 'completo'),
  );

  ngOnInit() {
    this.carregarDados();

    // Impede o navegador de abrir arquivos soltos fora da área do chat.
    const prevenir = (e: Event) => e.preventDefault();
    document.addEventListener('dragover', prevenir);
    document.addEventListener('drop', prevenir);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('dragover', prevenir);
      document.removeEventListener('drop', prevenir);
      this.pararMensagensEspera();
    });
  }

  // ── CONVERSAS ──────────────────────────────────────
  carregarDados() {
    this.loading.set(true);
    this.conversationService.listMyConversations(1, 5).subscribe({
      next: (res) => {
        const lista = res.data?.data || [];
        this.conversas.set(lista);
        this.recentes.set(
          lista.map((c: Conversation, i: number) => ({ id: i + 1, titulo: c.title, conversationId: c.id })),
        );
        this.loading.set(false);
      },
      error: () => {
        this.recentes.set([]);
        this.loading.set(false);
      },
    });
  }

  toggleSidebar() {
    this.sidebarAberta.update((v) => !v);
    if (this.sidebarAberta() && this.conversas().length === 0) {
      this.carregarConversas();
    }
  }

  carregarConversas() {
    this.carregandoConversas.set(true);
    this.conversationService.listMyConversations().subscribe({
      next: (res) => {
        this.conversas.set(res.data?.data || []);
        this.carregandoConversas.set(false);
      },
      error: () => this.carregandoConversas.set(false),
    });
  }

  abrirConversa(conversa: Conversation) {
    this.carregandoConversas.set(true);
    this.conversationService.getMessages(conversa.id).subscribe({
      next: (res) => {
        this.chatIniciado.set(true);
        this.currentConversationId.set(conversa.id);
        this.documentosAnexados.set([]);
        const mensagens = res.data?.messages || [];
        this.mensagens.set(
          mensagens.map((m: any) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
            createdAt: new Date(m.created_at),
          })),
        );
        this.carregandoConversas.set(false);
        this.sidebarAberta.set(false);
        this.scrollParaBaixo();
      },
      error: (err: unknown) => {
        this.carregandoConversas.set(false);
        this.notify.httpError(err, 'Não foi possível abrir a conversa.');
      },
    });
  }

  iniciarConsulta(item: ConsultaItem) {
    const conversa = item.conversationId && this.conversas().find((c) => c.id === item.conversationId);
    if (conversa) {
      this.abrirConversa(conversa);
      return;
    }
    this.pergunta.set(item.titulo);
    this.enviarPergunta();
  }

  novaConversa() {
    this.chatIniciado.set(false);
    this.mensagens.set([]);
    this.pergunta.set('');
    this.currentConversationId.set(null);
    this.documentosAnexados.set([]);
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
    const file = event.dataTransfer?.files?.[0];
    if (file) this.processarArquivo(file);
  }

  // ── DOCUMENTOS ─────────────────────────────────────
  processarArquivo(file: File) {
    if (!TIPOS_PERMITIDOS.includes(file.type)) {
      this.notify.error('Apenas arquivos PDF, TXT, PNG e JPG são suportados.', 'Formato inválido');
      return;
    }
    if (file.size > TAMANHO_MAXIMO) {
      this.notify.error('O arquivo deve ter no máximo 50MB.', 'Arquivo muito grande');
      return;
    }

    this.documentosAnexados.update((docs) => [
      ...docs,
      { document_id: '', rag_document_id: '', filename: file.name, status: 'enviando' },
    ]);
    this.uploadEmAndamento.set(true);

    this.documentService.upload(file, this.currentConversationId() || undefined).subscribe({
      next: (res) => {
        const data = (res as any).data || res;
        this.documentosAnexados.update((docs) =>
          docs.map((d) =>
            d.filename === file.name && d.status === 'enviando'
              ? {
                  document_id: data.document_id,
                  rag_document_id: data.rag_document_id,
                  filename: data.filename,
                  status: 'completo' as const,
                }
              : d,
          ),
        );
        if (!this.currentConversationId()) this.currentConversationId.set(data.conversation_id);
        this.uploadEmAndamento.set(false);
        this.chatIniciado.set(true);
        this.notify.success(`"${file.name}" foi indexado com sucesso!`, 'Documento enviado');
      },
      error: (err: unknown) => {
        this.documentosAnexados.update((docs) =>
          docs.map((d) =>
            d.filename === file.name && d.status === 'enviando' ? { ...d, status: 'erro' as const } : d,
          ),
        );
        this.uploadEmAndamento.set(false);
        this.notify.httpError(err, `Não foi possível enviar "${file.name}". Tente novamente.`, 'Erro no upload');
      },
    });
  }

  removerDocumento(doc: DocumentAttachment) {
    this.documentosAnexados.update((docs) => docs.filter((d) => d.document_id !== doc.document_id));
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
    this.enviando.set(true);
    this.pergunta.set('');
    this.adicionarMensagem({ role: 'user', content: texto, createdAt: new Date() });

    if (this.ehSaudacao(texto) && !this.temDocumentosCompletos()) {
      setTimeout(
        () => this.responder({ role: 'assistant', content: this.obterRespostaPadrao(texto), createdAt: new Date() }),
        600,
      );
      return;
    }

    this.iniciarMensagensEspera();
    const conversationId = this.currentConversationId();

    if (this.temDocumentosCompletos() && conversationId) {
      this.documentService.ask(texto, conversationId).subscribe({
        next: (res) => {
          const data = (res as any).data || res;
          if (data.conversation_id) this.currentConversationId.set(data.conversation_id);
          this.responder({ role: 'assistant', content: data.answer, pdf_url: data.pdf_url, createdAt: new Date() });
        },
        error: (err: unknown) => {
          this.responder({
            role: 'assistant',
            content: 'Desculpe, tive um problema ao consultar o documento. Pode tentar novamente?',
            createdAt: new Date(),
          });
          this.notify.httpError(err, 'Não foi possível processar sua pergunta sobre o documento.', 'Erro na consulta');
        },
      });
      return;
    }

    this.chatService.ask(texto, conversationId || undefined).subscribe({
      next: (response: ChatResponse) => {
        if (response.conversation_id) this.currentConversationId.set(response.conversation_id);
        this.responder({
          role: 'assistant',
          content: response.answer,
          sources: response.sources,
          interaction_id: response.interaction_id,
          pdf_url: response.pdf_url,
          createdAt: new Date(),
        });
      },
      error: (err: unknown) => {
        this.responder({
          role: 'assistant',
          content: 'Desculpe, tive um problema técnico ao acessar a base jurídica. Pode repetir?',
          createdAt: new Date(),
        });
        this.notify.httpError(err, 'Não foi possível acessar a base jurídica. Tente novamente.', 'Erro na consulta');
      },
    });
  }

  // ── ÁUDIO ──────────────────────────────────────────
  async toggleRecording() {
    if (this.audioService.isRecording()) {
      const audioBlob = await this.audioService.stopRecording();
      this.enviarAudio(audioBlob);
    } else {
      await this.audioService.startRecording();
    }
  }

  enviarAudio(blob: Blob) {
    this.enviando.set(true);
    this.chatIniciado.set(true);

    const formData = new FormData();
    formData.append('file', blob, 'audio-juridico.webm');
    const conversationId = this.currentConversationId();
    if (conversationId) formData.append('conversations_id', conversationId);

    this.chatService.sendAudio(formData).subscribe({
      next: (res) => {
        if (res.transcription) this.adicionarMensagem({ role: 'user', content: res.transcription });
        this.responder({ role: 'assistant', content: res.answer, sources: res.sources });
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.notify.httpError(err, 'Não foi possível processar o áudio. Tente novamente.', 'Erro no áudio');
      },
    });
  }

  private scrollParaBaixo() {
    this.messageList()?.scrollToBottom();
  }
}
