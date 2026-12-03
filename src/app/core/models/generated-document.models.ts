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

export function legalDocTypeLabel(tipo: LegalDocType | null | undefined): string {
  return LEGAL_DOC_TYPE_LABELS[tipo ?? 'outro'] ?? LEGAL_DOC_TYPE_LABELS.outro;
}

/** Limites do backend (data-model.md `generated_documents`). */
export const GENERATED_DOCUMENT_TITLE_MAX = 120;

export interface GeneratedDocument {
  id: string;
  title: string;
  filename: string;
  legal_doc_type: LegalDocType | null;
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
