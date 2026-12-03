/**
 * Baixa um arquivo a partir de uma URL assinada (o MinIO já responde como anexo, com o nome certo).
 * O `download` é um reforço para navegadores que respeitam o atributo em outra origem.
 */
export function saveFromUrl(doc: Document, url: string, filename?: string | null): void {
  const a = doc.createElement('a');
  a.href = url;
  a.rel = 'noopener';
  if (filename) a.download = filename;
  doc.body.appendChild(a);
  a.click();
  a.remove();
}
