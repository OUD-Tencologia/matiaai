import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { ChatService } from './chat.service';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';

describe('ChatService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient()]
    });
  });

  it('should be created', () => {
    const service = TestBed.inject(ChatService);
    expect(service).toBeTruthy();
  });
});

describe('ChatService.transcribe', () => {
  it('pede ao interceptor para não mostrar o aviso genérico (a tela de voz explica o motivo)', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(ChatService);
    const http = TestBed.inject(HttpTestingController);
    let texto = '';
    service.transcribe(new Blob(['x'], { type: 'audio/webm' })).subscribe((t) => (texto = t));
    const req = http.expectOne((r) => r.url.endsWith('/api/chat/transcribe'));
    expect(req.request.context.get(SKIP_GLOBAL_ERROR)).toBeTrue();
    req.flush({ success: true, data: { text: 'Qual o prazo?' } });
    expect(texto).toBe('Qual o prazo?');
    http.verify();
  });
});
