import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { GeneratedDocumentService } from './generated-document.service';

describe('GeneratedDocumentService', () => {
  let service: GeneratedDocumentService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api/generated-documents`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(GeneratedDocumentService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('suggestion envia a conversa e a mensagem e devolve só os dados', () => {
    let titulo = '';
    service.suggestion('c1', 'm1').subscribe((s) => (titulo = s.suggested_title));
    const req = http.expectOne((r) => r.url === `${base}/suggestion`);
    expect(req.request.params.get('conversation_id')).toBe('c1');
    expect(req.request.params.get('message_id')).toBe('m1');
    req.flush({ success: true, data: { suggested_title: 'Contestação' } });
    expect(titulo).toBe('Contestação');
  });

  it('suggestion sem mensagem não manda message_id', () => {
    service.suggestion('c1').subscribe();
    const req = http.expectOne((r) => r.url === `${base}/suggestion`);
    expect(req.request.params.has('message_id')).toBeFalse();
    req.flush({ success: true, data: {} });
  });

  it('generate faz POST com template_id null para o Modelo MATIA', () => {
    service.generate({ conversation_id: 'c1', template_id: null, include_signature: false }).subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ conversation_id: 'c1', template_id: null, include_signature: false });
    req.flush({ success: true, data: { document: {}, download_url: 'u' } });
  });

  it('downloadUrl pede uma URL nova pelo id', () => {
    let url = '';
    service.downloadUrl('d1').subscribe((r) => (url = r.url));
    http.expectOne(`${base}/d1/download-url`).flush({ success: true, data: { url: 'http://x/y', expires_at: 'z' } });
    expect(url).toBe('http://x/y');
  });

  it('setSkipConfirmation usa PATCH no perfil', () => {
    service.setSkipConfirmation(true).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/api/profile/me/document-preferences`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ skip_confirmation: true });
    req.flush({ success: true, data: { skip_confirmation: true } });
  });

  it('saveFromUrl clica num link temporário com o nome do arquivo', () => {
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    service.saveFromUrl('http://minio/a.docx', { filename: 'a.docx' });
    expect(click).toHaveBeenCalledTimes(1);
    expect(document.querySelector('a[download="a.docx"]')).toBeNull(); // removido depois do clique
  });
});
