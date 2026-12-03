import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { AuthService } from '@core/auth/auth.service';
import { ConfirmService } from '@core/confirm/confirm.service';
import { SnippetContextService } from '@core/snippets/snippet-context.service';
import { TextSnippet } from '../../data/text-snippet.models';
import { TextSnippetService } from '../../data/text-snippet.service';
import { TextosProntos } from './textos-prontos';

const item = (id: string, extra: Partial<TextSnippet>): TextSnippet => ({
  id, kind: 'snippet', category: 'Fechos', title: `Item ${id}`, content: 'Conteúdo', legal_doc_type: null, is_platform: false,
  sort_order: 0, created_at: '', updated_at: '', ...extra,
});

const ITENS = [
  item('1', { title: 'Termos em que', is_platform: true }),
  item('2', { title: 'Qualificação – Estado de MT', category: 'Qualificações', content: 'ESTADO DE MATO GROSSO' }),
  item('3', { title: 'Gerar contestação', kind: 'shortcut', category: 'Peças', is_platform: true, legal_doc_type: 'contestacao' }),
];

describe('TextosProntos (página)', () => {
  let service: jasmine.SpyObj<TextSnippetService>;
  let confirm: jasmine.SpyObj<ConfirmService>;

  const setup = async (role: 'USER' | 'SUPER-ADMIN' = 'USER') => {
    service = jasmine.createSpyObj('TextSnippetService', ['list', 'duplicate', 'remove', 'create', 'update']);
    service.list.and.returnValue(of(ITENS));
    service.duplicate.and.returnValue(of(item('9', { title: 'Termos em que (cópia)' })));
    service.remove.and.returnValue(of(undefined));
    confirm = jasmine.createSpyObj('ConfirmService', ['confirmDelete']);
    confirm.confirmDelete.and.resolveTo(true);
    await TestBed.configureTestingModule({
      imports: [TextosProntos],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        { provide: TextSnippetService, useValue: service },
        { provide: ConfirmService, useValue: confirm },
        { provide: SnippetContextService, useValue: { load: () => of({ nome: 'Ana' }) } },
        { provide: AuthService, useValue: { currentUser: signal({ role }) } },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();
    const f = TestBed.createComponent(TextosProntos);
    f.detectChanges();
    return { f, c: f.componentInstance, el: f.nativeElement as HTMLElement };
  };

  it('abas separam textos e atalhos, agrupados por categoria', async () => {
    const { c, f, el } = await setup();
    expect(c.grupos().map((g) => g.categoria)).toEqual(['Fechos', 'Qualificações']);
    expect(el.querySelectorAll('app-snippet-card').length).toBe(2);
    c.trocarAba('shortcut');
    f.detectChanges();
    expect(c.grupos().map((g) => g.categoria)).toEqual(['Peças']);
    expect(el.textContent).toContain('Contestação'); // tipo de peça no card
  });

  it('busca no título e no conteúdo (sem acento) e filtro por categoria', async () => {
    const { c } = await setup();
    c.busca.set('mato grosso');
    expect(c.filtrados().map((s) => s.id)).toEqual(['2']);
    c.busca.set('qualificacao');
    expect(c.filtrados().map((s) => s.id)).toEqual(['2']);
    c.busca.set('');
    c.categoria.set('Fechos');
    expect(c.filtrados().map((s) => s.id)).toEqual(['1']);
  });

  it('usuário comum não edita item da plataforma; SUPER-ADMIN edita', async () => {
    let { c } = await setup('USER');
    expect(c.podeEditar(ITENS[0])).toBeFalse();
    expect(c.podeEditar(ITENS[1])).toBeTrue();
    TestBed.resetTestingModule();
    ({ c } = await setup('SUPER-ADMIN'));
    expect(c.podeEditar(ITENS[0])).toBeTrue();
  });

  it('duplicar item da plataforma cria cópia pessoal e abre para editar', async () => {
    const { c } = await setup();
    await c.acao(ITENS[0], 'duplicate');
    expect(service.duplicate).toHaveBeenCalledWith('1');
    expect(c.itens().some((s) => s.id === '9')).toBeTrue();
    expect(c.formAberto()).toBeTrue();
    expect(c.editando()?.id).toBe('9');
  });

  it('excluir pede confirmação e tira da lista', async () => {
    const { c } = await setup();
    await c.acao(ITENS[1], 'delete');
    expect(confirm.confirmDelete).toHaveBeenCalled();
    expect(service.remove).toHaveBeenCalledWith('2');
    expect(c.itens().some((s) => s.id === '2')).toBeFalse();
  });

  it('item salvo de outro tipo troca a aba', async () => {
    const { c } = await setup();
    c.aoSalvar(item('10', { kind: 'shortcut', title: 'Novo atalho', category: 'Peças' }));
    expect(c.aba()).toBe('shortcut');
    expect(c.itens().length).toBe(4);
  });
});
