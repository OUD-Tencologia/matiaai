import type { RagCost, RagOperationRef } from './chat.models';
import type { AudioCitation } from '@core/models/audio-evidence';

// 1. Resposta do upload de documento (spec 003, contracts A.4: sem o ID do RAG)
export interface UploadDocumentResponse {
  document_id: string;       // ID LOCAL do documento
  filename: string;
  status: string;
  chunks_created: number | null;
  conversation_id: string;   // Conversa vinculada (nova ou existente)
  operation: RagOperationRef;
  usage: Record<string, unknown> | null;
  cost: RagCost | null;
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
  /** Spec 007: só quando a conversa tem áudio revisado */
  audio_citations?: AudioCitation[];
  audio_citation_warnings?: string[];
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
  /** identificador local do anexo na tela (o mesmo arquivo pode ser enviado duas vezes) */
  localId: string;
  /** ID LOCAL do documento no backend (vazio até concluir) */
  document_id: string;
  filename: string;
  status: 'enviando' | 'processando' | 'completo' | 'erro';
  /** chave do upload: reutilizada no "Tentar novamente" (spec 003) */
  idempotencyKey?: string;
  /** arquivo guardado para o "Tentar novamente" */
  file?: File;
  /** motivo da falha */
  erro?: string;
  /** a falha permite tentar de novo com a mesma chave */
  podeTentarDeNovo?: boolean;
}
