/**
 * Utilitários de cor para bibliotecas que exigem valores literais (ex.: Chart.js), mantendo os
 * tokens de `matia-tokens.ts` como fonte única.
 */

/** Converte `#rrggbb` (ou `#rgb`) em `rgba(r, g, b, alpha)`. */
export function withAlpha(hex: string, alpha: number): string {
  let h = hex.replace('#', '');
  if (h.length === 3) h = [...h].map((c) => c + c).join('');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
