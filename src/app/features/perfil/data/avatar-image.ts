/** Lado da foto enviada (quadrada). 512 px cobre o avatar grande com folga em telas 2×. */
export const LADO_AVATAR = 512;
/** Arquivo original aceito antes de reduzir (a foto enviada fica bem menor). */
export const TAMANHO_MAX_ORIGINAL = 10 * 1024 * 1024;
export const TIPOS_AVATAR = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Recorta o centro da imagem em um quadrado e reduz para LADO_AVATAR px em JPEG.
 * Assim a foto fica leve, sem metadados (EXIF/GPS) e sempre no mesmo formato.
 */
export async function prepararAvatar(arquivo: File): Promise<Blob> {
  if (!TIPOS_AVATAR.includes(arquivo.type)) throw new Error('Use uma imagem JPG, PNG ou WebP.');
  if (arquivo.size > TAMANHO_MAX_ORIGINAL) throw new Error('A imagem deve ter no máximo 10 MB.');

  const bitmap = await createImageBitmap(arquivo);
  const lado = Math.min(bitmap.width, bitmap.height);
  const destino = Math.min(LADO_AVATAR, lado);
  const canvas = document.createElement('canvas');
  canvas.width = destino;
  canvas.height = destino;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Seu navegador não conseguiu processar a imagem.');
  // Fundo branco: PNG transparente não vira preto no JPEG
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, destino, destino);
  ctx.drawImage(bitmap, (bitmap.width - lado) / 2, (bitmap.height - lado) / 2, lado, lado, 0, 0, destino, destino);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao gerar a imagem.'))), 'image/jpeg', 0.88),
  );
}
