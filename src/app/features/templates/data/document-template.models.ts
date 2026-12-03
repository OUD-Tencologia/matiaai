// Templates (papel timbrado) do usuário — spec 001, contracts/api.md §1.

export type TemplateSource = 'upload' | 'builder';
export type BuilderLayout = 'classic' | 'side_band';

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
};

export function emptyBuilderData(): BuilderData {
  return { layout: 'classic', office_name: '', tagline: '', address: '', phone: '', email: '', website: '', primary_color: '#1E3A5F', has_logo: false };
}
