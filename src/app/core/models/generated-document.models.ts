// Documento DOCX gerado a partir do chat (spec 001, contracts/api.md §4).
// Fica em core/models porque é usado pelo chat e por "Meus Documentos".

export type LegalDocType =
  | 'contestacao'
  | 'peticao_inicial'
  | 'peticao'
  | 'defesa'
  | 'minuta'
  | 'recurso'
  | 'parecer'
  | 'contrato'
  | 'outro';

export const LEGAL_DOC_TYPE_LABELS: Record<LegalDocType, string> = {
  contestacao: 'Contestação',
  peticao_inicial: 'Petição Inicial',
  peticao: 'Petição',
  defesa: 'Defesa',
  minuta: 'Minuta',
  recurso: 'Recurso',
  parecer: 'Parecer',
  contrato: 'Contrato',
  outro: 'Documento',
};

/**
 * Tipos de documento gerado: as peças e a degravação de áudio (spec 007). A degravação não é peça,
 * por isso fica fora de `LegalDocType` (atalhos e textos prontos não a aceitam).
 */
export type GeneratedDocType = LegalDocType | 'degravacao';

export const GENERATED_DOC_TYPE_LABELS: Record<GeneratedDocType, string> = {
  ...LEGAL_DOC_TYPE_LABELS,
  degravacao: 'Degravação',
};

export function legalDocTypeLabel(tipo: GeneratedDocType | null | undefined): string {
  return GENERATED_DOC_TYPE_LABELS[tipo ?? 'outro'] ?? LEGAL_DOC_TYPE_LABELS.outro;
}

/** Limites do backend (data-model.md `generated_documents`). */
export const GENERATED_DOCUMENT_TITLE_MAX = 120;

export interface GeneratedDocument {
  id: string;
  title: string;
  filename: string;
  legal_doc_type: GeneratedDocType | null;
  /** null = Modelo MATIA (ou template excluído depois) */
  template_id: string | null;
  template_name_snapshot: string;
  included_signature: boolean;
  conversation_id: string;
  source_message_id: string | null;
  file_size: number;
  created_at: string;
}

export interface TemporaryUrl {
  url: string;
  expires_at: string;
}

/** GET /api/generated-documents/suggestion — dados da janela "Gerar Word". */
export interface DocumentSuggestion {
  candidates: Array<{ message_id: string; excerpt: string; legal_doc_type: LegalDocType | null; created_at: string }>;
  selected_message_id: string;
  suggested_title: string;
  templates: Array<{ id: string; name: string; is_default: boolean }>;
  default_template_id: string | null;
  has_signature: boolean;
  skip_confirmation: boolean;
}

/** POST /api/generated-documents. `template_id`: ausente = padrão do usuário; null = Modelo MATIA. */
export interface GenerateDocumentPayload {
  conversation_id: string;
  message_id?: string;
  title?: string;
  template_id?: string | null;
  include_signature?: boolean;
}

export interface GenerateDocumentResult {
  document: GeneratedDocument;
  download_url: string;
}
