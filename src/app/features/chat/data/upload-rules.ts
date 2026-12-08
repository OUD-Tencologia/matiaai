/**
 * Regras do anexo antes do envio (spec 003, US4) — as mesmas do backend, que confere de novo
 * (inclusive o tipo pelo conteúdo). 15 MB = 15.000.000 bytes, igual à API RAG.
 */
export const MAX_UPLOAD_BYTES = 15_000_000;
export const LIMITE_UPLOAD_TEXTO = 'até 15 MB';

const TIPOS: Record<string, string> = {
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'image/png': 'png',
  'image/jpeg': 'jpeg',
  'image/jpg': 'jpeg',
};
const EXTENSOES = ['pdf', 'txt', 'png', 'jpg', 'jpeg'];

/** Motivo da recusa, ou null se o arquivo pode ser enviado. */
export function motivoRecusaArquivo(file: { name: string; size: number; type: string }): string | null {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  // Alguns sistemas não informam o tipo (type vazio): vale a extensão
  const tipoOk = file.type ? file.type in TIPOS : EXTENSOES.includes(ext);
  if (!tipoOk) return 'Apenas arquivos PDF, TXT, PNG e JPEG são suportados.';
  if (file.size === 0) return 'O arquivo está vazio.';
  if (file.size > MAX_UPLOAD_BYTES) return `O arquivo deve ter ${LIMITE_UPLOAD_TEXTO} (15.000.000 bytes).`;
  return null;
}
