import type { GeneratedDocument, LegalDocType } from '@core/models/generated-document.models';
import type { AudioCitation, AudioEvidenceListItem } from '@core/models/audio-evidence';

// 1. Conversa resumida (listagem)
export interface Conversation {
  id: string;
  user_id: string;
  company_id: string | null;
  title: string;
  is_favorite: boolean;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

// 2. Mensagem salva no banco. As respostas da IA guardam fontes e o PDF no metadata;
//    o backend devolve `pdf_url` já assinada (a URL expira, por isso é gerada a cada leitura).
export interface ConversationMessage {
  id: string;
  conversations_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata: {
    model?: string;
    origin?: string;
    sources?: unknown[];
    pdf_object?: string | null;
    interaction_id?: string;
    legal_doc_type?: LegalDocType | null;
    kind?: 'docx_offer';
    /** pergunta: operação que a enviou ao RAG e o pedido original (spec 003) */
    operation_id?: string;
    request?: { conversation_id: string | null; response_style?: string | null; document_type?: string | null };
    /** Spec 007: citações de áudio verificadas na resposta do chat documental */
    audio_citations?: AudioCitation[];
    audio_citation_warnings?: string[];
  } | null;
  /** Resposta da IA: validação e risco (null nas antigas) — spec 003 */
  confidence?: number | null;
  validation_status?: string | null;
  risk_level?: string | null;
  /** Estado da operação desta pergunta (só nas perguntas do próprio usuário, spec 003 A.5) */
  operation?: MessageOperation;
  pdf_url?: string;
  /** Documentos Word gerados a partir desta mensagem (spec 001) */
  documents?: GeneratedDocument[];
  created_at: string;
}

/** Operação de uma pergunta no histórico (spec 003, contracts A.5). */
export interface MessageOperation {
  id: string;
  idempotency_key: string;
  kind: 'ask' | 'document_ask' | 'upload';
  status: 'processing' | 'completed' | 'failed' | 'retryable' | 'uncertain';
  error_code: string | null;
  error_message: string | null;
}

/** Filtros da listagem de conversas (GET /conversations/me). */
export interface ConversationFilters {
  q?: string;
  favoritas?: boolean;
}

// 3. Wrapper padrão do successResponse do backend
export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

// 4. Dados paginados de conversas
export interface ConversationListData {
  data: Conversation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// 5. Dados paginados de mensagens
export interface ConversationMessagesData {
  conversation: Conversation;
  messages: ConversationMessage[];
  /** Spec 007: áudios de prova enviados nesta conversa (chips) */
  audio_evidences?: AudioEvidenceListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// 6. Tipos completos de resposta
export type ConversationListResponse = ApiResponse<ConversationListData>;
export type ConversationMessagesResponse = ApiResponse<ConversationMessagesData>;