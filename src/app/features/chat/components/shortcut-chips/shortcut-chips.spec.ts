import { TestBed } from '@angular/core/testing';
import { SnippetItem } from '../../data/snippet-lookup.service';
import { ShortcutChips } from './shortcut-chips';

describe('ShortcutChips', () => {
  const atalho = (id: string, title: string): SnippetItem => ({ id, title, kind: 'shortcut', category: 'Peças', content: 'Roteiro', is_platform: true, sort_order: 0 });

  it('um chip por atalho; clicar emite pick (sem enviar nada)', () => {
    const f = TestBed.createComponent(ShortcutChips);
    f.componentRef.setInput('shortcuts', [atalho('1', 'Gerar contestação'), atalho('2', 'Gerar recurso')]);
    f.detectChanges();
    const pick = jasmine.createSpy('pick');
    f.componentInstance.pick.subscribe(pick);
    const chips = (f.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('app-button button');
    expect(Array.from(chips).map((c) => c.textContent?.trim())).toEqual(['Gerar contestação', 'Gerar recurso']);
    chips[1].click();
    expect(pick).toHaveBeenCalledWith(jasmine.objectContaining({ id: '2' }));
  });

  it('sem atalhos não renderiza nada', () => {
    const f = TestBed.createComponent(ShortcutChips);
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).querySelector('.chips')).toBeNull();
  });
});
