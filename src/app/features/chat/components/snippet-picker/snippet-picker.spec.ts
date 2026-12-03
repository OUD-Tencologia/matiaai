import { TestBed } from '@angular/core/testing';
import { SnippetItem } from '../../data/snippet-lookup.service';
import { SnippetPicker } from './snippet-picker';

const item = (id: string, title: string, kind: SnippetItem['kind'] = 'snippet'): SnippetItem => ({
  id, title, kind, category: 'Fechos', content: `conteúdo ${id}`, is_platform: false, sort_order: 0,
});

describe('SnippetPicker', () => {
  const render = (inputs: Record<string, unknown>) => {
    const f = TestBed.createComponent(SnippetPicker);
    for (const [k, v] of Object.entries(inputs)) f.componentRef.setInput(k, v);
    f.detectChanges();
    return { f, el: f.nativeElement as HTMLElement };
  };

  it('lista as opções com a ativa marcada (aria-selected) e categoria/“Atalho”', () => {
    const { el } = render({ items: [item('1', 'Termos em que'), item('2', 'Gerar contestação', 'shortcut')], active: 1, listId: 'lst' });
    const opts = el.querySelectorAll('[role="option"]');
    expect(opts.length).toBe(2);
    expect(opts[1].getAttribute('aria-selected')).toBe('true');
    expect(opts[1].id).toBe('lst-opt-1');
    expect(opts[0].textContent).toContain('Fechos');
    expect(opts[1].textContent).toContain('Atalho');
  });

  it('clique emite pick; passar o mouse emite hover', () => {
    const { f, el } = render({ items: [item('1', 'A'), item('2', 'B')] });
    const pick = jasmine.createSpy('pick');
    const hover = jasmine.createSpy('hover');
    f.componentInstance.pick.subscribe(pick);
    f.componentInstance.hover.subscribe(hover);
    const opt = el.querySelectorAll<HTMLElement>('[role="option"]')[1];
    opt.dispatchEvent(new MouseEvent('mouseenter'));
    opt.click();
    expect(hover).toHaveBeenCalledWith(1);
    expect(pick).toHaveBeenCalledWith(jasmine.objectContaining({ id: '2' }));
  });

  it('sem resultados mostra o termo; carregando mostra aviso', () => {
    expect(render({ items: [], query: 'xyz' }).el.textContent).toContain('Nenhum texto com "xyz"');
    expect(render({ items: [], loading: true }).el.textContent).toContain('Carregando');
  });
});
