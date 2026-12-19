import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AudioEvidence, AudioTranscript } from '@core/models';
import { TranscriptDraft } from '../../data/transcript-draft';
import { TranscriptEditor } from './transcript-editor';

const TRANSCRICAO: AudioTranscript = {
  version: 'revised',
  revision: 3,
  speakers: [
    { key: 'S1', auto_label: 'Falante 1', display_name: null },
    { key: 'S2', auto_label: 'Falante 2', display_name: null },
  ],
  segments: [
    { position: 0, start_ms: 0, end_ms: 4000, label: '00:00:00', speaker_key: 'S1', text: 'Alô, quem fala?', inaudible: false },
    { position: 1, start_ms: 4000, end_ms: 9000, label: '00:00:04', speaker_key: 'S2', text: 'Sou eu. Paguei tudo em março.', inaudible: false },
    { position: 2, start_ms: 9000, end_ms: 12000, label: '00:00:09', speaker_key: 'S1', text: 'Certo.', inaudible: false },
  ],
};

const AUDIO = { id: 'a1', status: 'pronto_para_revisao', duration_ms: 60_000 } as AudioEvidence;

describe('TranscriptDraft (spec 007, T053)', () => {
  const d = () => TranscriptDraft.from(TRANSCRICAO, 60_000);

  it('renomear o falante vale para todos os trechos dele', () => {
    const r = d().renameSpeaker('S1', '  João (cliente) ');
    expect(r.speakerName('S1')).toBe('João (cliente)');
    expect(r.payload(false).speakers).toEqual([
      { key: 'S1', display_name: 'João (cliente)' },
      { key: 'S2', display_name: null },
    ]);
    expect(r.renameSpeaker('S1', '   ').speakerName('S1')).toBe('Falante 1');
  });

  it('juntar com o próximo concatena o texto e herda o fim do próximo', () => {
    const r = d().mergeNext(0);
    expect(r.segments.length).toBe(2);
    expect(r.segments[0]).toEqual({ start_ms: 0, end_ms: 9000, speaker_key: 'S1', text: 'Alô, quem fala? Sou eu. Paguei tudo em março.', inaudible: false });
    expect(d().mergeNext(2)).toEqual(d().mergeNext(2)); // último: nada muda
  });

  it('dividir no cursor: o novo trecho herda o início e o falante; o início é editável', () => {
    const r = d().splitAt(1, 'Sou eu.'.length);
    expect(r.segments.length).toBe(4);
    expect(r.segments[1]).toEqual({ start_ms: 4000, end_ms: null, speaker_key: 'S2', text: 'Sou eu.', inaudible: false });
    expect(r.segments[2]).toEqual({ start_ms: 4000, end_ms: 9000, speaker_key: 'S2', text: 'Paguei tudo em março.', inaudible: false });
    const ajustado = r.setStart(2, '00:00:06')!;
    expect(ajustado.segments[2].start_ms).toBe(6000);
    expect(r.setStart(2, '00:09:99')).toBeNull();
    expect(r.setStart(2, '02:00:00')).toBeNull();
  });

  it('validação: trecho vazio só se inaudível; minutagem sem voltar no tempo', () => {
    expect(d().setText(0, '  ').validate()).toContain('vazio');
    expect(d().setText(0, '').toggleInaudible(0).validate()).toBeNull();
    expect(d().setStart(2, '00:00:01')!.validate()).toContain('antes do anterior');
  });

  it('payload enviado: base_revision, trechos aparados e complete_review', () => {
    const p = d().setText(2, ' Certo, combinado. ').payload(true);
    expect(p.base_revision).toBe(3);
    expect(p.complete_review).toBeTrue();
    expect(p.segments[2]).toEqual({ start_ms: 9000, end_ms: 12000, speaker_key: 'S1', text: 'Certo, combinado.', inaudible: false });
  });
});

describe('TranscriptEditor (spec 007, T053)', () => {
  let fixture: ComponentFixture<TranscriptEditor>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TranscriptEditor],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    fixture = TestBed.createComponent(TranscriptEditor);
    fixture.componentRef.setInput('audio', AUDIO);
    fixture.componentRef.setInput('transcript', TRANSCRICAO);
    fixture.detectChanges();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('"Revisão concluída" envia o PUT com complete_review e emite saved', async () => {
    const salvo = jasmine.createSpy('saved');
    fixture.componentInstance.saved.subscribe(salvo);
    const p = fixture.componentInstance.salvar(true);
    const req = http.expectOne((r) => r.method === 'PUT' && r.url.endsWith('/api/audio-evidence/a1/transcript'));
    expect(req.request.body.complete_review).toBeTrue();
    expect(req.request.body.base_revision).toBe(3);
    expect(req.request.body.segments.length).toBe(3);
    req.flush({ success: true, data: { revision: 4, status: 'revisado', reindex_queued: true } });
    await p;
    expect(salvo).toHaveBeenCalledWith({ revision: 4, status: 'revisado', reindex_queued: true });
  });

  it('409 REVISION_CONFLICT mostra "alterada em outra janela" com a opção de recarregar', async () => {
    const recarregar = jasmine.createSpy('reload');
    fixture.componentInstance.reload.subscribe(recarregar);
    const p = fixture.componentInstance.salvar(false);
    http
      .expectOne(() => true)
      .flush({ success: false, error: { code: 'REVISION_CONFLICT', message: 'x', details: { current_revision: 5 } } }, { status: 409, statusText: 'Conflict' });
    await p;
    fixture.detectChanges();
    const alerta: HTMLElement = fixture.nativeElement.querySelector('.editor__conflict');
    expect(alerta.textContent).toContain('alterada em outra janela');
    alerta.querySelector('button')!.click();
    expect(recarregar).toHaveBeenCalled();
  });
});
