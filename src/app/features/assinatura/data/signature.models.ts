// Assinatura do usuário — spec 001, US3, contracts/api.md §2.

export interface Signature {
  id: string;
  display_name: string;
  qualification: string;
  oab_number: string;
  oab_uf: string;
  city: string | null;
  closing_text: string | null;
  image_url: string | null;
  /** "Advogada - OAB nº 0215876/SP" */
  formatted_line: string;
  /** ex.: IMAGE_BACKGROUND_NOT_WHITE */
  warnings: string[];
}

/** Campos enviados no `data` do PUT. */
export interface SignatureData {
  display_name: string;
  qualification: string;
  oab_number: string;
  oab_uf: string;
  city?: string | null;
  closing_text?: string | null;
}

export const SIGNATURE_LIMITS = {
  display_name: 120,
  qualification: 80,
  oab_number: 10,
  city: 80,
  closing_text: 200,
  imageBytes: 1024 * 1024,
} as const;

/** 1–7 dígitos e uma letra opcional (inscrição suplementar). Pontos, espaços e hífens são ignorados. */
export const OAB_REGEX = /^\d{1,7}[A-Za-z]?$/;

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const;

export const QUALIFICATION_SUGGESTIONS = ['Advogado', 'Advogada', 'Procurador do Estado', 'Procuradora do Estado', 'Defensor Público', 'Defensora Pública'];

export const CLOSING_SUGGESTIONS = ['Termos em que, pede deferimento.', 'Nestes termos, pede deferimento.', 'Pede e espera deferimento.'];

export function normalizeOab(v: string): string {
  return v.replace(/[.\s-]/g, '').toUpperCase();
}

/** "Advogada - OAB nº 0215876/SP" (mesmo formato do backend). */
export function formatSignatureLine(s: Pick<SignatureData, 'qualification' | 'oab_number' | 'oab_uf'>): string {
  return `${s.qualification.trim()} - OAB nº ${normalizeOab(s.oab_number)}/${s.oab_uf.trim().toUpperCase()}`;
}
