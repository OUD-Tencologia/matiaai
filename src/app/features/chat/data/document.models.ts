import type { RagCost, RagOperationRef } from './chat.models';

// 1. Resposta do upload de documento
export interface UploadDocumentResponse {
  document_id: string;       // ID interno do banco
  rag_document_id: string;   // UUID do RAG
  filename: string;
  status: string;
  chunks_created: number;
  conversation_id: string;   // Conversa vinculada (nova ou existente)
  usage: {
    embedding: {
      total_tokens: number;
    };
  };
  cost: {
    total: {
      brl: number;
      usd: number;
    };
  };
}

// 2. Fonte de um trecho do documento (document_id = ID LOCAL do documento)
export interface DocumentSource {
  document_id: string | null;
  filename: string | null;
  page_start?: number | null;
  page_end?: number | null;
  trecho: string;
  score: number | null;
}

// 3. Resposta do ask sobre documento (spec 003, contracts A.3)
export interface AskDocumentResponse {
  answer: string;
  conversation_id: string;
  message_id?: string;
  interaction_id: string | null;
  sources: DocumentSource[];
  confidence: number | null;
  validation_status: string | null;
  risk_level: string | null;
  pdf_url?: string | null;
  operation: RagOperationRef;
  usage: Record<string, unknown> | null;
  cost: RagCost | null;
}

// 4. DTO enviado para o ask de documento
export interface AskDocumentDTO {
  question: string;
  conversation_id: string;
  response_style?: 'objetiva' | 'equilibrada' | 'detalhada' | 'didatica';
}

// 5. Documento exibido na tela (anexo na conversa)
export interface DocumentAttachment {
  document_id: string;
  rag_document_id: string;
  filename: string;
  status: 'enviando' | 'processando' | 'completo' | 'erro';
}