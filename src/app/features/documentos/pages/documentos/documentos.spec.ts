import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Router, provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { ConfirmService } from '@core/confirm/confirm.service';
import { DocumentsLibraryService, LibraryDocument, LibraryPage } from '../../data/documents-library.service';
import { Documentos } from './documentos';

const doc = (id: string, extra: Partial<LibraryDocument> = {}): LibraryDocument => ({
  id, title: `Documento ${id}`, filename: `documento-${id}.docx`, legal_doc_type: 'contestacao', template_id: null,
  template_name_snapshot: 'Modelo MATIA', included_signature: false, conversation_id: `c${id}`, source_message_id: `m${id}`,
  file_size: 20480, created_at: '2026-11-20T15:00:00Z', conversation_title: 'Ação de cobrança', ...extra,
});

const pagina = (items: LibraryDocument[], extra: Partial<LibraryPage> = {}): LibraryPage => ({
  items, page: 1, limit: 20, total: items.length, totalPages: 1, ...extra,
});

describe('Documentos (página)', () => {
  let service: jasmine.SpyObj<DocumentsLibraryService>;
  let confirm: jasmine.SpyObj<ConfirmService>;

  const setup = async (primeira = pagina([doc('1'), doc('2', { legal_doc_type: null, title: 'Parecer' })])) => {
    service = jasmine.createSpyObj('DocumentsLibraryService', ['list', 'rename', 'remove', 'download']);
    service.list.and.returnValue(of(primeira));
    service.remove.and.returnValue(of(undefined));
    service.download.and.returnValue(of({ url: 'u', expires_at: '' }));
    confirm = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    confirm.confirmDelete.and.resolveTo(true);
    await TestBed.configureTestingModule({
      imports: [Documentos],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: DocumentsLibraryService, useValue: service },
        { provide: ConfirmService, useValue: confirm },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    const f = TestBed.createComponent(Documentos);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  };

  it('lista os documentos com tipo, modelo, conversa e ações', async () => {
    const { el } = await setup();
    expect(service.list).toHaveBeenCalledWith({ q: '', legal_doc_type: null, from: null, to: null }, 1, 20);
    const texto = el.textContent ?? '';
    expect(texto).toContain('Documento 1');
    expect(texto).toContain('Contestação');
    expect(texto).toContain('Conversa: Ação de cobrança');
    expect(texto).toContain('20 KB');
    expect(el.querySelectorAll('app-button[icon="pi pi-download"]').length).toBe(2);
    expect(texto).toContain('1–2 de 2 documentos');
  });

  it('busca com espera (debounce) e filtros voltam para a página 1', fakeAsync(async () => {
    const { c } = await setup();
    service.list.calls.reset();
    c.onBusca('cobr');
    c.onBusca('cobrança');
    tick(300);
    expect(service.list).toHaveBeenCalledTimes(1);
    expect(service.list.calls.mostRecent().args[0].q).toBe('cobrança');
    c.onFiltro('tipo', 'recurso');
    c.onFiltro('de', '2026-11-01');
    expect(service.list.calls.mostRecent().args).toEqual([{ q: 'cobrança', legal_doc_type: 'recurso', from: '2026-11-01', to: null }, 1, 20]);
  }));

  it('período invertido não consulta e mostra o aviso', async () => {
    const { c, f, el } = await setup();
    service.list.calls.reset();
    c.onFiltro('de', '2026-11-20');
    service.list.calls.reset();
    c.onFiltro('ate', '2026-11-01');
    f.detectChanges();
    expect(service.list).not.toHaveBeenCalled();
    expect(el.textContent).toContain('A data inicial precisa ser anterior');
  });

  it('paginação pelo servidor', async () => {
    const { c, f, el } = await setup(pagina([doc('1')], { total: 25, totalPages: 2 }));
    f.detectChanges();
    expect(el.textContent).toContain('Página 1 de 2');
    service.list.and.returnValue(of(pagina([doc('21')], { page: 2, total: 25, totalPages: 2 })));
    c.irParaPagina(2);
    expect(service.list.calls.mostRecent().args[1]).toBe(2);
    expect(c.pagina()).toBe(2);
  });

  it('"Abrir conversa" leva ao chat com a conversa e a mensagem de origem', async () => {
    const { c } = await setup();
    const router = TestBed.inject(Router);
    const nav = spyOn(router, 'navigate').and.resolveTo(true);
    c.abrirConversa(doc('1'));
    expect(nav).toHaveBeenCalledWith(['/matia/chat'], { queryParams: { conversation: 'c1', message: 'm1' } });
  });

  it('baixar usa a URL nova do serviço', async () => {
    const { c } = await setup();
    c.baixar(doc('1'));
    expect(service.download).toHaveBeenCalledWith(jasmine.objectContaining({ id: '1' }));
    expect(c.ocupado()).toBeNull();
  });

  it('excluir pede confirmação e recarrega a lista', async () => {
    const { c } = await setup();
    service.list.calls.reset();
    await c.excluir(doc('1'));
    expect(confirm.confirmDelete).toHaveBeenCalled();
    expect(service.remove).toHaveBeenCalledWith('1');
    expect(service.list).toHaveBeenCalled();
  });

  it('renomear atualiza a linha', async () => {
    const { c } = await setup();
    c.renomear(doc('1'));
    expect(c.renomearAberto()).toBeTrue();
    c.aoRenomear({ ...doc('1'), title: 'Contestação – Sr. João', filename: 'contestacao-sr-joao.docx' });
    expect(c.itens()[0]).toEqual(jasmine.objectContaining({ title: 'Contestação – Sr. João', filename: 'contestacao-sr-joao.docx' }));
  });

  it('sem documentos e sem filtro mostra como criar o primeiro', async () => {
    const { el } = await setup(pagina([]));
    expect(el.textContent).toContain('Nenhum documento ainda');
  });
});
