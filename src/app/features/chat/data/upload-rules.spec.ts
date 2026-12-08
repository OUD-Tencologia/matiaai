import { MAX_UPLOAD_BYTES, motivoRecusaArquivo } from './upload-rules';

describe('motivoRecusaArquivo (spec 003, US4)', () => {
  const arq = (name: string, size: number, type: string) => ({ name, size, type });

  it('aceita PDF/TXT/PNG/JPEG até exatamente 15.000.000 bytes', () => {
    expect(motivoRecusaArquivo(arq('a.pdf', MAX_UPLOAD_BYTES, 'application/pdf'))).toBeNull();
    expect(motivoRecusaArquivo(arq('a.txt', 10, 'text/plain'))).toBeNull();
    expect(motivoRecusaArquivo(arq('a.png', 10, 'image/png'))).toBeNull();
    expect(motivoRecusaArquivo(arq('a.jpg', 10, 'image/jpeg'))).toBeNull();
  });

  it('15.000.001 bytes é recusado, com o limite na mensagem', () => {
    expect(motivoRecusaArquivo(arq('a.pdf', MAX_UPLOAD_BYTES + 1, 'application/pdf'))).toContain('15 MB');
  });

  it('tipo não suportado ou vazio é recusado', () => {
    expect(motivoRecusaArquivo(arq('a.docx', 10, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))).toContain('PDF, TXT, PNG e JPEG');
    expect(motivoRecusaArquivo(arq('a.pdf', 0, 'application/pdf'))).toContain('vazio');
  });

  it('sem tipo informado pelo sistema, vale a extensão', () => {
    expect(motivoRecusaArquivo(arq('notas.txt', 10, ''))).toBeNull();
    expect(motivoRecusaArquivo(arq('planilha.xlsx', 10, ''))).not.toBeNull();
  });
});
