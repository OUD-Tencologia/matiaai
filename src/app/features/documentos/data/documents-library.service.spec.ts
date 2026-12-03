import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { DocumentsLibraryService, libraryErrorMessage } from './documents-library.service';

describe('DocumentsLibraryService', () => {
  let service: DocumentsLibraryService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api/generated-documents`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DocumentsLibraryService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('list manda só os filtros preenchidos e lê a paginação do meta', () => {
    let pagina: any;
    service.list({ q: '  contest ', legal_doc_type: 'contestacao', from: '2026-11-01', to: null }, 2, 20).subscribe((p) => (pagina = p));
    const req = http.expectOne((r) => r.url === base);
    const p = req.request.params;
    expect(p.get('q')).toBe('contest');
    expect(p.get('legal_doc_type')).toBe('contestacao');
    expect(p.get('from')).toBe('2026-11-01');
    expect(p.has('to')).toBeFalse();
    expect(p.get('page')).toBe('2');
    req.flush({ success: true, data: [{ id: 'd1' }], meta: { page: 2, limit: 20, total: 21, totalPages: 2 } });
    expect(pagina).toEqual(jasmine.objectContaining({ page: 2, total: 21, totalPages: 2 }));
    expect(pagina.items.length).toBe(1);
  });

  it('rename (PATCH) e remove (DELETE)', () => {
    service.rename('d1', 'Novo').subscribe();
    const put = http.expectOne(`${base}/d1`);
    expect(put.request.method).toBe('PATCH');
    expect(put.request.body).toEqual({ title: 'Novo' });
    put.flush({ success: true, data: { id: 'd1', title: 'Novo' } });
    service.remove('d1').subscribe();
    const del = http.expectOne(`${base}/d1`);
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('download pede URL nova e aciona o download com o nome do arquivo', () => {
    const doc = TestBed.inject(DOCUMENT);
    const clicados: HTMLAnchorElement[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement) {
      clicados.push(this);
    });
    service.download({ id: 'd1', filename: 'contestacao.docx' }).subscribe();
    http.expectOne(`${base}/d1/download-url`).flush({ success: true, data: { url: 'https://minio/x', expires_at: '' } });
    expect(clicados.length).toBe(1);
    expect(clicados[0].href).toBe('https://minio/x');
    expect(clicados[0].download).toBe('contestacao.docx');
    expect(doc.body.contains(clicados[0])).toBeFalse();
  });

  it('mensagens de erro', () => {
    expect(libraryErrorMessage({ error: { error: { code: 'ERR_1000', message: 'Informe o título.' } } }, 'x')).toBe('Informe o título.');
    expect(libraryErrorMessage({ status: 404 }, 'x')).toContain('não existe mais');
    expect(libraryErrorMessage({ status: 500 }, 'falhou')).toBe('falhou');
  });
});
