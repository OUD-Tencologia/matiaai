// Textos prontos e atalhos de peças — spec 001, US4, contracts/api.md §3.
import { LegalDocType } from '@core/models';

export type SnippetKind = 'snippet' | 'shortcut';
export type SnippetScope = 'all' | 'mine' | 'platform';

export interface TextSnippet {
  id: string;
  kind: SnippetKind;
  category: string;
  title: string;
  content: string;
  legal_doc_type: LegalDocType | null;
  is_platform: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TextSnippetInput {
  kind: SnippetKind;
  category: string;
  title: string;
  content: string;
  legal_doc_type?: LegalDocType | null;
}

export interface SnippetFilter {
  kind?: SnippetKind;
  category?: string;
  q?: string;
  scope?: SnippetScope;
}

export const SNIPPET_LIMITS = { category: 60, title: 120, content: 20000 } as const;

export const KIND_LABELS: Record<SnippetKind, string> = {
  snippet: 'Texto pronto',
  shortcut: 'Atalho de peça',
};

export const CATEGORY_SUGGESTIONS = ['Fechos', 'Qualificações', 'Pedidos', 'Preliminares', 'Jurisprudência', 'Peças'];
