import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { VoiceInputService } from './voice-input.service';

/** Reconhecimento de fala falso: o teste dispara os eventos à mão. */
class FakeRecognition {
  static ultimo: FakeRecognition;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  started = false;
  constructor() {
    FakeRecognition.ultimo = this;
  }
  start() {
    this.started = true;
  }
  stop() {
    this.onend?.();
  }
  abort() {}
  falar(texto: string, isFinal: boolean) {
    this.onresult?.({ resultIndex: 0, results: [{ isFinal, 0: { transcript: texto } }] });
  }
}

describe('VoiceInputService', () => {
  let service: VoiceInputService;
  const w = window as unknown as { SpeechRecognition?: unknown };
  let original: unknown;

  beforeEach(() => {
    original = w.SpeechRecognition;
    w.SpeechRecognition = FakeRecognition;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(VoiceInputService);
  });

  afterEach(() => {
    service.cancel();
    w.SpeechRecognition = original;
  });

  it('mostra o texto parcial e entrega o texto final ao parar', async () => {
    const onResult = jasmine.createSpy('onResult');
    await service.start({ onResult, onError: fail });

    const rec = FakeRecognition.ultimo;
    expect(rec.lang).toBe('pt-BR');
    expect(service.status()).toBe('listening');

    rec.falar('qual o prazo', false);
    expect(service.interim()).toBe('qual o prazo');

    rec.falar('qual o prazo do recurso', true);
    service.stop();

    expect(onResult).toHaveBeenCalledWith('qual o prazo do recurso');
    expect(service.status()).toBe('idle');
    expect(service.interim()).toBe('');
  });

  it('explica quando o microfone foi bloqueado', async () => {
    const onError = jasmine.createSpy('onError');
    await service.start({ onResult: fail, onError });
    FakeRecognition.ultimo.onerror?.({ error: 'not-allowed' });
    FakeRecognition.ultimo.onend?.();
    expect(onError.calls.mostRecent().args[0]).toContain('Permita o acesso ao microfone');
  });

  it('cancelar descarta o que foi dito', async () => {
    const onResult = jasmine.createSpy('onResult');
    await service.start({ onResult, onError: fail });
    FakeRecognition.ultimo.falar('texto', true);
    service.cancel();
    expect(onResult).not.toHaveBeenCalled();
    expect(service.status()).toBe('idle');
  });
});
