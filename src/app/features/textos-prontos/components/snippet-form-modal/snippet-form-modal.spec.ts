import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { TextSnippet } from '../../data/text-snippet.models';
import { TextSnippetService } from '../../data/text-snippet.service';
import { SnippetFormModal } from './snippet-form-modal';

const SALVO = { id: 'n1', kind: 'snippet', category: 'Fechos', title: 'T', content: 'C', legal_doc_type: null, is_platform: false } as TextSnippet;

describe('SnippetFormModal', () => {
  let service: jasmine.SpyObj<TextSnippetService>;

  const setup = async (inputs: Record<string, unknown> = {}) => {
    service = jasmine.createSpyObj('TextSnippetService', ['create', 'update']);
    service.create.and.returnValue(of(SALVO));
    service.update.and.returnValue(of(SALVO));
    await TestBed.configureTestingModule({
      imports: [SnippetFormModal],
      providers: [provideNoopAnimations(), { provide: TextSnippetService, useValue: service }, MessageService, ConfirmationService],
    }).compileComponents();
    const f = TestBed.createComponent(SnippetFormModal);
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.componentInstance.visible.set(true);
    f.detectChanges();
    return f.componentInstance;
  };

  it('valida título, categoria e conteúdo antes de salvar', async () => {
    const c = await setup();
    c.salvar();
    expect(service.create).not.toHaveBeenCalled();
    expect(Object.keys(c.erros())).toEqual(['titulo', 'categoria', 'conteudo']);
  });

  it('atalho novo vem com categoria "Peças" e envia o tipo de peça', async () => {
    const c = await setup({ kind: 'shortcut' });
    expect(c.categoria()).toBe('Peças');
    c.titulo.set(' Gerar agravo ');
    c.conteudo.set('Roteiro');
    c.tipoPeca.set('recurso');
    c.salvar();
    expect(service.create).toHaveBeenCalledWith(
      { kind: 'shortcut', title: 'Gerar agravo', category: 'Peças', content: 'Roteiro', legal_doc_type: 'recurso' },
      'mine',
    );
  });

  it('SUPER-ADMIN pode marcar como item da plataforma', async () => {
    const c = await setup({ superAdmin: true });
    c.titulo.set('Global');
    c.categoria.set('Fechos');
    c.conteudo.set('Texto');
    c.plataforma.set(true);
    c.salvar();
    expect(service.create.calls.mostRecent().args[1]).toBe('platform');
  });

  it('editar preenche com o item e usa update', async () => {
    const c = await setup({ snippet: { ...SALVO, title: 'Antigo' } });
    expect(c.titulo()).toBe('Antigo');
    c.titulo.set('Novo');
    c.salvar();
    expect(service.update).toHaveBeenCalledWith('n1', jasmine.objectContaining({ title: 'Novo' }));
  });

  it('inserir variável sem cursor coloca no fim do conteúdo', async () => {
    const c = await setup();
    c.conteudo.set('Assinado por ');
    (c as any).conteudoEl = () => undefined;
    (c as any).inserirVariavel('nome');
    expect(c.conteudo()).toBe('Assinado por {nome}');
  });
});
