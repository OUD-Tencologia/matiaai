// Templates (papel timbrado) do usuário — spec 001, contracts/api.md §1.

export type TemplateSource = 'upload' | 'builder';
export type BuilderLayout = 'classic' | 'side_band' | 'centered' | 'top_band' | 'footer_band';

/** Fontes oferecidas (mesma lista do backend): instaladas no Word e com equivalente no LibreOffice. */
export const BUILDER_FONTS = ['Georgia', 'Times New Roman', 'Garamond', 'Cambria', 'Book Antiqua', 'Arial', 'Calibri', 'Verdana'] as const;
export type BuilderFont = (typeof BUILDER_FONTS)[number];
export const DEFAULT_HEADING_FONT: BuilderFont = 'Georgia';
export const DEFAULT_BODY_FONT: BuilderFont = 'Arial';
const SERIFADAS: readonly BuilderFont[] = ['Georgia', 'Times New Roman', 'Garamond', 'Cambria', 'Book Antiqua'];

/** `font-family` do CSS com fallback, para a pré-visualização. */
export function cssFontFamily(font: BuilderFont | undefined, padrao: BuilderFont): string {
  const f = font ?? padrao;
  return `'${f}', ${SERIFADAS.includes(f) ? 'serif' : 'sans-serif'}`;
}

export const FONT_OPTIONS = BUILDER_FONTS.map((f) => ({ label: f, value: f, group: SERIFADAS.includes(f) ? 'Com serifa' : 'Sem serifa' }));

/** Campos do formulário guiado (data-model.md `builder_data`). */
export interface BuilderData {
  layout: BuilderLayout;
  office_name: string;
  tagline?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  primary_color: string;
  /** Fonte do timbre (nome, lema, contatos). */
  heading_font?: BuilderFont;
  /** Fonte do texto da peça. */
  body_font?: BuilderFont;
  has_logo: boolean;
}

export interface DocumentTemplate {
  id: string;
  name: string;
  source: TemplateSource;
  original_filename: string | null;
  file_size: number;
  has_content_marker: boolean;
  builder_data: BuilderData | null;
  logo_url: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  /** ex.: LOGO_LOW_RESOLUTION */
  warnings?: string[];
}

/** Limites do backend (data-model.md). */
export const TEMPLATE_LIMITS = {
  name: 100,
  office_name: 80,
  tagline: 120,
  address: 200,
  phone: 30,
  website: 100,
  fileBytes: 10 * 1024 * 1024,
  logoBytes: 2 * 1024 * 1024,
  logoMinWidth: 300,
} as const;

export const LAYOUT_LABELS: Record<BuilderLayout, string> = {
  classic: 'Cabeçalho clássico',
  side_band: 'Faixa lateral',
  centered: 'Centralizado',
  top_band: 'Faixa superior',
  footer_band: 'Rodapé destacado',
};

export function emptyBuilderData(): BuilderData {
  return { layout: 'classic', office_name: '', tagline: '', address: '', phone: '', email: '', website: '', primary_color: '#1E3A5F', heading_font: DEFAULT_HEADING_FONT, body_font: DEFAULT_BODY_FONT, has_logo: false };
}
