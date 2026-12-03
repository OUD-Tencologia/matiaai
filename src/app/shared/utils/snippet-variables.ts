/**
 * Variáveis dos textos prontos (spec 001, FR-031): substituídas no momento da inserção.
 *   {data}   → data de hoje por extenso ("3 de dezembro de 2026")
 *   {cidade} → cidade da assinatura
 *   {nome}   → nome da assinatura (ou do perfil)
 *   {oab}    → "0215876/SP"
 * Variável sem valor fica como está, para o usuário ver o que falta preencher.
 */
export interface SnippetContext {
  nome?: string | null;
  cidade?: string | null;
  oab?: string | null;
  data?: Date;
}

export const SNIPPET_VARIABLES = ['data', 'cidade', 'nome', 'oab'] as const;

export function dataPorExtenso(data: Date = new Date()): string {
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }).format(data);
}

export function applySnippetVariables(texto: string, ctx: SnippetContext = {}): string {
  const valores: Record<string, string | null | undefined> = {
    data: dataPorExtenso(ctx.data),
    cidade: ctx.cidade?.trim(),
    nome: ctx.nome?.trim(),
    oab: ctx.oab?.trim(),
  };
  return texto.replace(/\{(data|cidade|nome|oab)\}/gi, (marca, nome: string) => valores[nome.toLowerCase()] || marca);
}

/** Variáveis usadas no texto, sem repetição (para a dica no formulário). */
export function usedSnippetVariables(texto: string): string[] {
  return [...new Set([...texto.matchAll(/\{(data|cidade|nome|oab)\}/gi)].map((m) => m[1].toLowerCase()))];
}
