import type { AudioCitation } from '@core/models/audio-evidence';
import type { GeneratedDocument, LegalDocType } from '@core/models';
import type { RagFailure } from './rag-failure';

// 1. A fonte: lei (RAG ou MCP) ou trecho de documento enviado (document_id = ID LOCAL)
export interface ChatSource {
  titulo?: string;
  numero_norma?: string;
  artigo?: string | null;
  url_oficial?: string;
  /** fonte documental (spec 003) */
  document_id?: string | null;
  filename?: string | null;
  page_start?: number | null;
  page_end?: number | null;
  trecho: string;
  ano_norma?: number;
  source_type?: 'rag' | 'mcp'; // Adicionado para sabermos se veio do banco ou do agente externo
  score?: number | null;
}

/** Operação idempotente que gerou a resposta (spec 003). replayed = devolvida do registro, sem nova consulta. */
export interface RagOperationRef {
  id: string;
  status: 'completed';
  replayed: boolean;
}

/** Custo da consulta. `null` = pendente/indisponível (diferente de zero). */
export interface RagCost {
  total: { usd: number | null; brl: number | null; pricing_status: string | null };
  exchange_rate: { usd_brl: number | null; exchange_status: string | null } | null;
}

// 2. A resposta completa do Backend (DTO)
export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
  /** id da interação no RAG; null quando não houve consulta ao RAG */
  interaction_id: string | null;
  /** 'docx_offer' = resposta curta a um pedido só de Word */
  kind?: 'docx_offer';
  conversation_id: string; //Para manter o histórico no Angular
  confidence?: number | null;
  risk_level?: string | null;
  validation_status?: string | null;
  usage?: Record<string, unknown> | null;
  cost?: RagCost | null;
  operation?: RagOperationRef;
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

/**
 * Um envio do usuário que pode ser repetido (spec 003). A chave é gerada UMA vez por envio:
 * "Tentar novamente" reenvia o mesmo pedido com a mesma chave, e o backend não duplica nada.
 */
export interface PendingSend {
  question: string;
  idempotencyKey: string;
  /** conversa no momento do envio (undefined = conversa nova) */
  conversationId?: string;
  documentType?: string | null;
  /** pergunta sobre os documentos da conversa (/documents/ask) */
  documental: boolean;
}

// 3. O que o Angular exibe na tela (Bolhas de Chat)
export interface ChatMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  createdAt?: Date;
  interaction_id?: string | null;
  pdf_url?: string | null;
  legal_doc_type?: LegalDocType | null;
  /** Documentos Word gerados a partir desta resposta */
  documents?: GeneratedDocument[];
  /** Validação e risco da resposta, como vieram do motor de IA (spec 003) */
  validation_status?: string | null;
  risk_level?: string | null;
  /** 'docx_offer' = resposta curta a um pedido só de Word (sem botão "Gerar Word") */
  kind?: 'docx_offer';
  /** Aviso de falha (spec 003): estado, mensagem e espera sugerida */
  failure?: RagFailure;
  /** Envio a repetir com a mesma chave ("Verificar novamente"/"Tentar novamente"); ausente se a falha é definitiva */
  pendingSend?: PendingSend;
  /** Spec 007: trechos de áudio citados na resposta (minutagem verificada) */
  audio_citations?: AudioCitation[];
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
