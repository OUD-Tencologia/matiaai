import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { TestBed } from '@angular/core/testing';

import { DocumentService } from './document.service';

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DocumentService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});

describe('DocumentService.ask — idempotência (spec 003)', () => {
  it('envia a chave no cabeçalho, desembrulha { data } e deixa a tela tratar o erro', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(DocumentService);
    const http = TestBed.inject(HttpTestingController);
    let resposta: unknown;
    service.ask({ question: 'Resuma', conversationId: 'c1', idempotencyKey: 'f'.repeat(32) }).subscribe((r) => (resposta = r));
    const req = http.expectOne((r) => r.url.endsWith('/api/documents/ask'));
    expect(req.request.headers.get('Idempotency-Key')).toBe('f'.repeat(32));
    expect(req.request.context.get(SKIP_GLOBAL_ERROR)).toBeTrue();
    expect(req.request.body).toEqual(jasmine.objectContaining({ question: 'Resuma', conversation_id: 'c1' }));
    req.flush({ success: true, data: { answer: 'ok' } });
    expect(resposta).toEqual(jasmine.objectContaining({ answer: 'ok' }));
    http.verify();
  });
});

describe('DocumentService.upload — idempotência (spec 003)', () => {
  it('multipart sem Content-Type manual, com a chave no cabeçalho, desembrulhando { data }', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(DocumentService);
    const http = TestBed.inject(HttpTestingController);
    let resposta: unknown;
    service.upload(new File(['%PDF-1.7'], 'a.pdf', { type: 'application/pdf' }), 'u'.repeat(32), 'c1').subscribe((r) => (resposta = r));
    const req = http.expectOne((r) => r.url.endsWith('/api/documents/upload?conversation_id=c1'));
    expect(req.request.body instanceof FormData).toBeTrue();
    expect(req.request.headers.has('Content-Type')).toBeFalse();
    expect(req.request.headers.get('Idempotency-Key')).toBe('u'.repeat(32));
    expect(req.request.context.get(SKIP_GLOBAL_ERROR)).toBeTrue();
    req.flush({ success: true, data: { document_id: 'd1' } });
    expect(resposta).toEqual(jasmine.objectContaining({ document_id: 'd1' }));
    http.verify();
  });
});
