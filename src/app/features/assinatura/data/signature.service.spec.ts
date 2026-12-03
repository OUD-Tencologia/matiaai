import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { formatSignatureLine, normalizeOab } from './signature.models';
import { SignatureService, signatureErrorMessage } from './signature.service';

describe('SignatureService', () => {
  let service: SignatureService;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/api/signature`;
  const DADOS = { display_name: 'Ana', qualification: 'Advogada', oab_number: '215876', oab_uf: 'SP', city: null, closing_text: null };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(SignatureService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('get devolve a assinatura ou null', () => {
    let valor: unknown = 'x';
    service.get().subscribe((s) => (valor = s));
    http.expectOne(base).flush({ success: true, data: null });
    expect(valor).toBeNull();
  });

  it('save envia PUT multipart com data JSON e a imagem', () => {
    const img = new File(['p'], 'assinatura.png', { type: 'image/png' });
    service.save(DADOS, img).subscribe((s) => expect(s.id).toBe('s1'));
    const req = http.expectOne(base);
    expect(req.request.method).toBe('PUT');
    const body = req.request.body as FormData;
    expect(JSON.parse(body.get('data') as string)).toEqual(DADOS);
    expect((body.get('image') as File).name).toBe('assinatura.png');
    req.flush({ success: true, data: { id: 's1' } });
  });

  it('save sem imagem não manda o campo image', () => {
    service.save(DADOS).subscribe();
    const req = http.expectOne(base);
    expect((req.request.body as FormData).has('image')).toBeFalse();
    req.flush({ success: true, data: { id: 's1' } });
  });

  it('removeImage e remove usam DELETE', () => {
    service.removeImage().subscribe();
    expect(http.expectOne(`${base}/image`).request.method).toBe('DELETE');
    service.remove().subscribe();
    const req = http.expectOne(base);
    expect(req.request.method).toBe('DELETE');
    req.flush(null);
  });

  it('preferência "não perguntar": lê de /profile/me e grava em document-preferences', () => {
    let lido = false;
    service.skipConfirmation().subscribe((v) => (lido = v));
    http.expectOne(`${environment.apiUrl}/api/profile/me`).flush({ docx_skip_confirmation: true });
    expect(lido).toBeTrue();
    service.setSkipConfirmation(false).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/api/profile/me/document-preferences`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ skip_confirmation: false });
    req.flush({ success: true, data: { skip_confirmation: false } });
  });

  it('mensagens de erro amigáveis', () => {
    const erro = (code: string, message?: string) => ({ error: { error: { code, message } } });
    expect(signatureErrorMessage(erro('SIGNATURE_INVALID_OAB'), 'f')).toContain('1 a 7 dígitos');
    expect(signatureErrorMessage(erro('FILE_TOO_LARGE'), 'f')).toContain('1 MB');
    expect(signatureErrorMessage(erro('ERR_1000', 'UF da OAB inválida.'), 'f')).toBe('UF da OAB inválida.');
    expect(signatureErrorMessage(erro('ERR_5000', 'stack'), 'falhou')).toBe('falhou');
  });

  it('formatação igual à do backend', () => {
    expect(normalizeOab(' 215.876-a ')).toBe('215876A');
    expect(formatSignatureLine({ qualification: 'Advogada ', oab_number: '215876', oab_uf: 'sp' })).toBe('Advogada - OAB nº 215876/SP');
  });
});
