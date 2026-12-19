import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AudioTermsService } from '@core/audio/audio-terms.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { SKIP_GLOBAL_ERROR } from '@core/http/http-context';
import { AudioEvidenceService, mensagemErroEnvio, motivoRecusaAudio } from './audio-evidence.service';
import { HttpErrorResponse } from '@angular/common/http';

const AUDIO = { id: 'a1', original_name: 'ligacao.ogg', status: 'na_fila', conversation_id: 'c1' };
const erro = (status: number, code: string, details: Record<string, unknown> = {}) => ({
  success: false,
  error: { code, message: 'x', details },
});

/** Deixa as promessas (async/await do serviço) andarem até a próxima requisição. */
const passo = () => new Promise((r) => setTimeout(r));

describe('AudioEvidenceService (spec 007, T035)', () => {
  let service: AudioEvidenceService;
  let http: HttpTestingController;
  let confirm: jasmine.SpyObj<ConfirmService>;
  let terms: AudioTermsService;

  beforeEach(() => {
    confirm = jasmine.createSpyObj<ConfirmService>('ConfirmService', ['confirm']);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: ConfirmService, useValue: confirm }],
    });
    service = TestBed.inject(AudioEvidenceService);
    http = TestBed.inject(HttpTestingController);
    terms = TestBed.inject(AudioTermsService);
  });

  afterEach(() => http.verify());

  const file = () => new File([new Uint8Array([79, 103, 103, 83])], 'ligacao.ogg', { type: 'audio/ogg' });

  it('envia multipart para a conversa, sem notificação global, e devolve o áudio', async () => {
    const p = service.enviar(file(), 'c1');
    await passo();
    const req = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/') && r.params.get('conversation_id') === 'c1');
    expect(req.request.body instanceof FormData).toBeTrue();
    expect(req.request.context.get(SKIP_GLOBAL_ERROR)).toBeTrue();
    req.flush({ success: true, data: AUDIO }, { status: 201, statusText: 'Created' });
    expect(await p).toEqual({ kind: 'enviado', audio: AUDIO as never });
  });

  it('chat novo: envia sem conversation_id', async () => {
    const p = service.enviar(file(), null);
    await passo();
    const req = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/'));
    expect(req.request.params.has('conversation_id')).toBeFalse();
    req.flush({ success: true, data: AUDIO });
    expect((await p).kind).toBe('enviado');
  });

  it('428: abre o termo e, aceito, repete o envio', async () => {
    const solicitar = spyOn(terms, 'solicitarAceite').and.resolveTo(true);
    const p = service.enviar(file(), 'c1');
    await passo();
    http.expectOne((r) => r.url.endsWith('/api/audio-evidence/')).flush(erro(428, 'TERMS_REQUIRED', { current_version: 'v2' }), {
      status: 428,
      statusText: 'Precondition Required',
    });
    await passo();
    expect(solicitar).toHaveBeenCalledWith('v2');
    http.expectOne((r) => r.url.endsWith('/api/audio-evidence/')).flush({ success: true, data: AUDIO });
    expect((await p).kind).toBe('enviado');
  });

  it('428 com o termo recusado: cancela sem novo envio', async () => {
    spyOn(terms, 'solicitarAceite').and.resolveTo(false);
    const p = service.enviar(file(), 'c1');
    await passo();
    http.expectOne(() => true).flush(erro(428, 'TERMS_REQUIRED', { current_version: 'v1' }), { status: 428, statusText: 'x' });
    expect(await p).toEqual({ kind: 'cancelado' });
  });

  it('409 duplicata: "Guardar cópia" repete com duplicate_action=keep_copy', async () => {
    confirm.confirm.and.resolveTo(true);
    const p = service.enviar(file(), 'c1');
    await passo();
    http.expectOne(() => true).flush(erro(409, 'AUDIO_DUPLICATE', { existing_audio_id: 'old' }), { status: 409, statusText: 'x' });
    await passo();
    const req = http.expectOne((r) => r.params.get('duplicate_action') === 'keep_copy');
    req.flush({ success: true, data: AUDIO });
    expect((await p).kind).toBe('enviado');
    expect(confirm.confirm.calls.mostRecent().args[0]).toEqual(jasmine.objectContaining({ acceptLabel: 'Guardar cópia', rejectLabel: 'Abrir existente' }));
  });

  it('409 duplicata: "Abrir existente" devolve o id do áudio já enviado', async () => {
    confirm.confirm.and.resolveTo(false);
    const p = service.enviar(file(), 'c1');
    await passo();
    http.expectOne(() => true).flush(erro(409, 'AUDIO_DUPLICATE', { existing_audio_id: 'old' }), { status: 409, statusText: 'x' });
    expect(await p).toEqual({ kind: 'abrir_existente', audioId: 'old' });
  });

  it('413/415/422 viram mensagens em pt-BR', async () => {
    const p = service.enviar(file(), 'c1');
    await passo();
    http.expectOne(() => true).flush(null, { status: 413, statusText: 'Too Large' });
    expect(await p).toEqual({ kind: 'erro', message: 'O áudio deve ter até 200 MB.' });

    const r415 = new HttpErrorResponse({ status: 415, error: erro(415, 'UNSUPPORTED_MEDIA_TYPE') });
    expect(mensagemErroEnvio(r415)).toBe('x');
    expect(mensagemErroEnvio(new HttpErrorResponse({ status: 422, error: null }))).toContain('2 horas');
  });

  it('retry em áudio revisado: confirma a substituição e repete com replace_revised=true', async () => {
    confirm.confirm.and.resolveTo(true);
    const p = service.retry('a1');
    await passo();
    const primeiro = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/a1/retry'));
    expect(primeiro.request.body).toEqual({});
    primeiro.flush(erro(409, 'CONFIRM_REPLACE_REVISED'), { status: 409, statusText: 'x' });
    await passo();
    const segundo = http.expectOne((r) => r.url.endsWith('/api/audio-evidence/a1/retry'));
    expect(segundo.request.body).toEqual({ replace_revised: true });
    segundo.flush({ success: true, data: { ...AUDIO, status: 'na_fila' } });
    expect((await p)?.status).toBe('na_fila' as never);
  });

  it('recusa local: formato, vazio e limite', () => {
    expect(motivoRecusaAudio({ name: 'a.pdf', size: 10, type: 'application/pdf' })).toContain('Formato');
    expect(motivoRecusaAudio({ name: 'a.opus', size: 0, type: '' })).toContain('vazio');
    expect(motivoRecusaAudio({ name: 'a.mp3', size: 200_000_001, type: 'audio/mpeg' })).toContain('200 MB');
    expect(motivoRecusaAudio({ name: 'a.m4a', size: 10, type: '' })).toBeNull();
  });
});
