import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SnippetItem, SnippetLookupService } from '../../data/snippet-lookup.service';
import { ChatComposer, findSlashTrigger } from './chat-composer';

const ATALHO: SnippetItem = { id: 'a1', kind: 'shortcut', category: 'Peças', title: 'Gerar recurso', content: 'Elabore um recurso...', legal_doc_type: 'recurso', is_platform: true, sort_order: 0 };
const FECHO: SnippetItem = { id: 's1', kind: 'snippet', category: 'Fechos', title: 'Termos em que', content: 'Termos em que,\npede deferimento.', is_platform: true, sort_order: 0 };

describe('ChatComposer', () => {
  let fixture: ComponentFixture<ChatComposer>;
  let component: ChatComposer;
  let sendButton: () => HTMLButtonElement;

  beforeEach(async () => {
    const lookup = {
      loaded: signal(true),
      ensureLoaded: jasmine.createSpy('ensureLoaded'),
      search: (q: string) => ('termos em que'.startsWith(q.toLowerCase()) ? [FECHO] : 'gerar recurso'.startsWith(q.toLowerCase()) ? [ATALHO] : []),
      render: (s: SnippetItem) => s.content,
    };
    await TestBed.configureTestingModule({
      imports: [ChatComposer],
      providers: [{ provide: SnippetLookupService, useValue: lookup }],
    }).compileComponents();
    fixture = TestBed.createComponent(ChatComposer);
    component = fixture.componentInstance;
    fixture.detectChanges();
    sendButton = () => fixture.nativeElement.querySelector('app-button[icon="pi pi-send"] button');
  });

  it('desabilita o envio com o texto vazio', () => {
    expect(sendButton().disabled).toBeTrue();
  });

  it('emite send com texto e bloqueia enquanto aguarda a resposta', () => {
    const sent = jasmine.createSpy('send');
    component.send.subscribe(sent);

    component.text.set('Qual o prazo do recurso?');
    fixture.detectChanges();
    sendButton().click();
    expect(sent).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('sending', true);
    fixture.detectChanges();
    expect(sendButton().disabled).toBeTrue();
  });

  it('mostra um chip por documento anexado', () => {
    fixture.componentRef.setInput('attachments', [
      { localId: 'a1', document_id: '1', filename: 'contrato.pdf', status: 'completo' },
      { localId: 'a2', document_id: '', filename: 'parecer.pdf', status: 'enviando' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-attachment-chip').length).toBe(2);
  });

  const textarea = () => fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
  const digitar = async (valor: string) => {
    const el = textarea();
    el.value = valor;
    el.setSelectionRange(valor.length, valor.length);
    el.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const tecla = (key: string, extra: KeyboardEventInit = {}) => {
    const ev = new KeyboardEvent('keydown', { key, cancelable: true, ...extra });
    textarea().dispatchEvent(ev);
    fixture.detectChanges();
    return ev;
  };

  it('Enter envia; Shift+Enter não envia (quebra a linha)', () => {
    const sent = jasmine.createSpy('send');
    component.send.subscribe(sent);
    component.text.set('Pergunta');
    fixture.detectChanges();
    expect(tecla('Enter', { shiftKey: true }).defaultPrevented).toBeFalse();
    expect(sent).not.toHaveBeenCalled();
    expect(tecla('Enter').defaultPrevented).toBeTrue();
    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('"/" + termo abre as sugestões; Enter insere o texto no lugar do "/termo" e não envia', async () => {
    const sent = jasmine.createSpy('send');
    component.send.subscribe(sent);
    await digitar('Por fim, /term');
    expect(fixture.nativeElement.querySelector('app-snippet-picker')).toBeTruthy();
    expect(textarea().getAttribute('aria-expanded')).toBe('true');
    tecla('Enter');
    expect(sent).not.toHaveBeenCalled();
    expect(component.text()).toBe('Por fim, Termos em que,\npede deferimento.');
    expect(fixture.nativeElement.querySelector('app-snippet-picker')).toBeNull();
  });

  it('atalho inserido pelo "/" avisa a página (para mandar o tipo de peça); texto pronto não', async () => {
    const usados: SnippetItem[] = [];
    component.shortcutUsed.subscribe((s) => usados.push(s));
    await digitar('/term');
    tecla('Enter');
    expect(usados).toEqual([]);
    await digitar('/gerar');
    tecla('Enter');
    expect(usados.map((s) => s.legal_doc_type)).toEqual(['recurso']);
  });

  it('Esc fecha as sugestões', async () => {
    await digitar('/ter');
    tecla('Escape');
    expect(fixture.nativeElement.querySelector('app-snippet-picker')).toBeNull();
  });

  it('sem sugestão e com espaço no termo, a lista some (a pessoa só está escrevendo)', async () => {
    await digitar('/xyz abc');
    expect(fixture.nativeElement.querySelector('app-snippet-picker')).toBeNull();
  });

  it('findSlashTrigger: só no início ou depois de espaço, sem quebra de linha', () => {
    expect(findSlashTrigger('/ter', 4)).toEqual({ start: 0, query: 'ter' });
    expect(findSlashTrigger('ok /', 4)).toEqual({ start: 3, query: '' });
    expect(findSlashTrigger('http://x', 8)).toBeNull();
    expect(findSlashTrigger('a/b', 3)).toBeNull();
    expect(findSlashTrigger('/ter\nmais', 9)).toBeNull();
  });

  it('gravando: barra com onda, cronômetro, ✓ conclui e Esc cancela', () => {
    const confirmou = jasmine.createSpy('confirm');
    const cancelou = jasmine.createSpy('cancel');
    component.voiceConfirm.subscribe(confirmou);
    component.voiceCancel.subscribe(cancelou);
    fixture.componentRef.setInput('voiceStatus', 'listening');
    fixture.componentRef.setInput('voiceLevels', [0, 0.5, 1]);
    fixture.componentRef.setInput('voiceElapsed', 67);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.rec-bar')).toBeTruthy();
    expect(textarea().classList).toContain('is-hidden');
    expect(el.querySelectorAll('.rec-wave__bar').length).toBe(3);
    expect(el.querySelector('.rec-time')?.textContent?.trim()).toBe('1:07');

    (el.querySelector('.rec-confirm button') as HTMLButtonElement).click();
    expect(confirmou).toHaveBeenCalledTimes(1);
    el.querySelector('.rec-bar')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(cancelou).toHaveBeenCalledTimes(1);
  });

  it('transcrevendo: mostra o aviso e bloqueia o cancelar', () => {
    fixture.componentRef.setInput('voiceStatus', 'transcribing');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.rec-transcribing')?.textContent).toContain('Transcrevendo');
    expect((el.querySelector('app-button[icon="pi pi-times"] button') as HTMLButtonElement).disabled).toBeTrue();
  });

  describe('áudio de prova (spec 007, T036)', () => {
    it('o anexo aceita áudio e vários arquivos, emitindo um fileSelected por arquivo', () => {
      const input: HTMLInputElement = fixture.nativeElement.querySelector('input[type="file"]');
      expect(input.multiple).toBeTrue();
      expect(input.accept).toContain('.ogg');
      expect(input.accept).toContain('.m4a');
      expect(input.accept).toContain('.pdf');
      const emitidos: File[] = [];
      component.fileSelected.subscribe((f) => emitidos.push(f));
      const dt = new DataTransfer();
      dt.items.add(new File(['a'], 'um.ogg', { type: 'audio/ogg' }));
      dt.items.add(new File(['b'], 'dois.mp3', { type: 'audio/mpeg' }));
      input.files = dt.files;
      input.dispatchEvent(new Event('change'));
      expect(emitidos.map((f) => f.name)).toEqual(['um.ogg', 'dois.mp3']);
    });

    it('mostra os chips de áudio com o progresso e emite openAudio ao clicar', () => {
      const abrir = jasmine.createSpy('openAudio');
      component.openAudio.subscribe(abrir);
      fixture.componentRef.setInput('audios', [
        {
          localId: 'x1',
          filename: 'ligacao.ogg',
          uploadPct: null,
          audio: {
            id: 'x1', original_name: 'ligacao.ogg', status: 'transcrevendo', status_label: 'Transcrevendo…',
            conversation_id: 'c1', progress: { window: 2, windows: 5 }, failure_message: null, pending_analyses: 0,
          },
        },
        { localId: 'x2', filename: 'reuniao.m4a', uploadPct: 40, audio: null },
      ]);
      fixture.detectChanges();
      const chips: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('app-audio-chip'));
      expect(chips.length).toBe(2);
      expect(chips[0].textContent).toContain('Transcrevendo… 2/5');
      expect(chips[1].textContent).toContain('Enviando… 40%');
      chips[0].querySelector('button')!.click();
      expect(abrir).toHaveBeenCalledTimes(1);
    });
  });
});
