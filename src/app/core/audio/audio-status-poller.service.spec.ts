import { TestBed, fakeAsync, flushMicrotasks, tick } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { AudioEvidence, AudioEvidenceListItem } from '@core/models';
import { of } from 'rxjs';
import { AudioEvidenceApi } from './audio-evidence-api.service';
import { AUDIO_POLL_INTERVAL_MS, AudioStatusPoller, AudioUpdate } from './audio-status-poller.service';

const ev = (o: object) => of(o as unknown as AudioEvidence);

const item = (over: Partial<AudioUpdate> = {}) =>
  ({
    id: 'a1',
    original_name: 'ligacao.ogg',
    status: 'transcrevendo',
    status_label: 'Transcrevendo…',
    conversation_id: 'c1',
    progress: { window: 1, windows: 3 },
    failure_message: null,
    pending_analyses: 0,
    ...over,
  }) as AudioUpdate;

describe('AudioStatusPoller (spec 007, T037)', () => {
  let api: jasmine.SpyObj<AudioEvidenceApi>;
  let notify: jasmine.SpyObj<NotificationService>;
  let poller: AudioStatusPoller;

  beforeEach(() => {
    api = jasmine.createSpyObj<AudioEvidenceApi>('AudioEvidenceApi', ['list', 'get']);
    notify = jasmine.createSpyObj<NotificationService>('NotificationService', ['success', 'info', 'error']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AudioEvidenceApi, useValue: api },
        { provide: NotificationService, useValue: notify },
      ],
    });
    poller = TestBed.inject(AudioStatusPoller);
  });

  afterEach(() => poller.stop());

  const pagina = (items: AudioUpdate[]) => of({ items: items as unknown as AudioEvidenceListItem[], total: items.length, page: 1, totalPages: 1 });

  it('sem pendências: consulta uma vez e para', fakeAsync(() => {
    api.list.and.returnValue(pagina([]));
    poller.start();
    flushMicrotasks();
    tick(AUDIO_POLL_INTERVAL_MS * 3);
    expect(api.list).toHaveBeenCalledTimes(1);
    expect(api.list.calls.first().args[0]).toEqual(jasmine.objectContaining({ status: 'pending' }));
  }));

  it('com pendências: consulta a cada 10 s, emite o progresso e avisa quando fica pronto', fakeAsync(() => {
    const vistos: AudioUpdate[] = [];
    poller.updates.subscribe((u) => vistos.push(u));
    api.list.and.returnValues(pagina([item()]), pagina([item({ progress: { window: 2, windows: 3 } })]), pagina([]));
    api.get.and.returnValue(ev({ ...item({ status: 'pronto_para_revisao', status_label: 'Pronto para revisão', progress: null }), analyses: [] }));

    poller.start();
    flushMicrotasks();
    tick(AUDIO_POLL_INTERVAL_MS);
    flushMicrotasks();
    tick(AUDIO_POLL_INTERVAL_MS);
    flushMicrotasks();

    expect(api.list).toHaveBeenCalledTimes(3);
    expect(vistos.map((v) => [v.status, v.progress?.window ?? null])).toEqual([
      ['transcrevendo', 1],
      ['transcrevendo', 2],
      ['pronto_para_revisao', null],
    ]);
    expect(notify.success).toHaveBeenCalledWith('"ligacao.ogg" está pronto para revisão.', 'Transcrição pronta');
    tick(AUDIO_POLL_INTERVAL_MS * 2);
    expect(api.list).toHaveBeenCalledTimes(3);
  }));

  it('falha avisa com o motivo; acompanhar() religa o intervalo', fakeAsync(() => {
    api.list.and.returnValues(pagina([]), pagina([]));
    api.get.and.returnValue(ev({ ...item({ status: 'falhou', failure_message: 'Cota esgotada.' }), analyses: [] }));
    poller.start();
    flushMicrotasks();
    poller.acompanhar(item({ status: 'na_fila' }));
    tick(AUDIO_POLL_INTERVAL_MS);
    flushMicrotasks();
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(notify.error).toHaveBeenCalledWith('Cota esgotada.', 'Transcrição falhou');
  }));

  it('análise concluída (pending_analyses cai) avisa', fakeAsync(() => {
    api.list.and.returnValues(pagina([item({ status: 'revisado', pending_analyses: 1 })]), pagina([]));
    api.get.and.returnValue(ev({ ...item({ status: 'revisado' }), analyses: [{ status: 'pronta' }] }));
    poller.start();
    flushMicrotasks();
    tick(AUDIO_POLL_INTERVAL_MS);
    flushMicrotasks();
    expect(notify.info).toHaveBeenCalledWith('A análise de "ligacao.ogg" terminou.', 'Análise do áudio');
  }));
});
