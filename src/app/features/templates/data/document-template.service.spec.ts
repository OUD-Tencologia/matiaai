import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { DocumentTemplateService, templateErrorMessage } from './document-template.service';

describe('DocumentTemplateService', () => {
  let service: DocumentTemplateService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api/document-templates`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DocumentTemplateService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('upload envia multipart com arquivo, nome e padrão', () => {
    const file = new File(['x'], 'Timbrado.docx');
    service.upload(file, ' Meu ', true).subscribe((t) => expect(t.id).toBe('t1'));
    const req = http.expectOne(`${base}/upload`);
    const body = req.request.body as FormData;
    expect(body.get('name')).toBe('Meu');
    expect(body.get('is_default')).toBe('true');
    expect((body.get('file') as File).name).toBe('Timbrado.docx');
    req.flush({ success: true, data: { id: 't1' } });
  });

  it('builder envia data JSON com nome/padrão e o logo', () => {
    const logo = new File(['p'], 'logo.png', { type: 'image/png' });
    service.createFromBuilder({ layout: 'classic', office_name: 'Silva', primary_color: '#000000' }, 'Timbre', false, logo).subscribe();
    const req = http.expectOne(`${base}/builder`);
    const body = req.request.body as FormData;
    expect(JSON.parse(body.get('data') as string)).toEqual({ layout: 'classic', office_name: 'Silva', primary_color: '#000000', name: 'Timbre', is_default: false });
    expect(body.get('logo')).toBeTruthy();
    req.flush({ success: true, data: { id: 't2' } });
  });

  it('update manda só o que mudou; remove_logo quando pedido', () => {
    service.update('t1', { name: 'Novo', removeLogo: true }).subscribe();
    const req = http.expectOne(`${base}/t1`);
    expect(req.request.method).toBe('PUT');
    const body = req.request.body as FormData;
    expect(body.get('name')).toBe('Novo');
    expect(body.get('remove_logo')).toBe('true');
    expect(body.has('data')).toBeFalse();
    req.flush({ success: true, data: { id: 't1' } });
  });

  it('mensagens amigáveis por código', () => {
    const erro = (code: string, message = 'msg do servidor') => ({ error: { error: { code, message } } });
    expect(templateErrorMessage(erro('TEMPLATE_PROTECTED'), 'x')).toContain('protegido');
    expect(templateErrorMessage(erro('TEMPLATE_NAME_TAKEN'), 'x')).toContain('nome');
    expect(templateErrorMessage(erro('FILE_TOO_LARGE', 'Grande demais'), 'x')).toBe('Grande demais');
    expect(templateErrorMessage(erro('ERR_9999'), 'padrão')).toBe('padrão');
    expect(templateErrorMessage(null, 'padrão')).toBe('padrão');
  });
});
