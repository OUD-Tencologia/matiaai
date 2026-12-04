import { TestBed, discardPeriodicTasks, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { VoiceInputService, mensagemDeTranscricao } from './voice-input.service';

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

describe('mensagemDeTranscricao', () => {
  it('mostra o motivo vindo do servidor e trata sem conexão, excesso e áudio longo', () => {
    const servidor = { status: 503, error: { success: false, error: { code: 'TRANSCRIPTION_UNAVAILABLE', message: 'O limite de uso do serviço de transcrição (Gemini) acabou.' } } };
    expect(mensagemDeTranscricao(servidor)).toContain('limite de uso');
    expect(mensagemDeTranscricao({ status: 0 })).toContain('Sem conexão');
    expect(mensagemDeTranscricao({ status: 429 })).toContain('Aguarde');
    expect(mensagemDeTranscricao({ status: 413 })).toContain('longo');
    expect(mensagemDeTranscricao({ status: 500 })).toContain('Não foi possível transcrever');
  });
});

describe('VoiceInputService', () => {
  let service: VoiceInputService;
  const w = window as unknown as { SpeechRecognition?: unknown };
  let original: unknown;

  beforeEach(() => {
    localStorage.removeItem('matia_voz_servidor');
    original = w.SpeechRecognition;
    w.SpeechRecognition = FakeRecognition;
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(VoiceInputService);
  });

  afterEach(() => {
    service.cancel();
    w.SpeechRecognition = original;
    localStorage.removeItem('matia_voz_servidor');
  });

  it('falha de rede do serviço do navegador: lembra de usar o servidor neste navegador', async () => {
    const erros: string[] = [];
    await service.start({ onResult: () => undefined, onError: (m) => erros.push(m) });
    const rec = FakeRecognition.ultimo;
    rec.onerror?.({ error: 'network' });
    rec.onend?.();
    expect(erros[0]).toContain('pelo servidor');
    expect(localStorage.getItem('matia_voz_servidor')).toBe('1');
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

describe('VoiceInputService (cronômetro)', () => {
  it('conta os segundos enquanto ouve e zera ao parar', fakeAsync(() => {
    const w = window as unknown as { SpeechRecognition?: unknown };
    const original = w.SpeechRecognition;
    w.SpeechRecognition = class {
      lang = '';
      continuous = false;
      interimResults = false;
      onresult = null;
      onerror = null;
      onend: (() => void) | null = null;
      start() {}
      stop() {
        this.onend?.();
      }
      abort() {}
    };
    localStorage.removeItem('matia_voz_servidor');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const service = TestBed.inject(VoiceInputService);
    spyOn(navigator.mediaDevices, 'getUserMedia').and.returnValue(new Promise(() => undefined));
    void service.start({ onResult: () => undefined, onError: () => undefined });
    tick(3100);
    expect(service.elapsed()).toBe(3);
    service.stop();
    expect(service.elapsed()).toBe(0);
    expect(service.status()).toBe('idle');
    w.SpeechRecognition = original;
    discardPeriodicTasks();
  }));
});
