import type { GeneratedDocument, LegalDocType } from '@core/models';

// 1. A fonte da lei (RAG ou MCP)
export interface ChatSource {
  titulo: string;
  numero_norma: string;
  artigo?: string | null;
  url_oficial: string;
  trecho: string;
  ano_norma?: number;
  source_type?: 'rag' | 'mcp'; // Adicionado para sabermos se veio do banco ou do agente externo
  score?: number | null;
}

// 2. A resposta completa do Backend (DTO)
export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
  interaction_id: string;
  conversation_id: string; //Para manter o histórico no Angular
  confidence?: number;
  risk_level?: string;
  usage?: any;
  pdf_url?: string | null;
  // Spec 001 (contracts/api.md §6)
  /** id da resposta do assistente salva no banco */
  message_id?: string;
  legal_doc_type?: LegalDocType | null;
  document_offer?: DocumentOffer | null;
}

/** Oferta de Word na resposta do chat. Com `document`, o Word já foi gerado ("não perguntar novamente"). */
export interface DocumentOffer {
  requested: true;
  /** null → ainda não há peça na conversa */
  source_message_id: string | null;
  document?: GeneratedDocument;
  download_url?: string;
}

// 3. O que o Angular exibe na tela (Bolhas de Chat)
export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  createdAt?: Date;
  interaction_id?: string;
  pdf_url?: string | null;
  legal_doc_type?: LegalDocType | null;
  /** Documentos Word gerados a partir desta resposta */
  documents?: GeneratedDocument[];
  /** 'docx_offer' = resposta curta a um pedido só de Word (sem botão "Gerar Word") */
  kind?: 'docx_offer';
}

// 4. O que o Angular envia para o Backend
export interface AskQuestionDTO {
  question: string;
  conversation_id?: string; // Se for nulo, o backend cria uma conversa nova
  response_style?: 'objetiva' | 'equilibrada' | 'detalhada';
  /** Dica do tipo de peça quando a pergunta nasce de um atalho (spec 001, US6) */
  document_type?: string | null;
}

// 5. Atalho exibido na tela inicial do chat (conversas recentes)
export interface ConsultaItem {
  id: number;
  titulo: string;
  conversationId?: string;
}
