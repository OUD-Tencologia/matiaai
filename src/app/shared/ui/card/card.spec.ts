import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Card } from './card';

@Component({
  imports: [Card],
  template: `
    <app-card id="static" title="Resumo" subtitle="Últimos 30 dias"><p>conteúdo</p></app-card>
    <app-card id="interactive" interactive [selected]="selected()" (activated)="count = count + 1"><span>item</span></app-card>
  `,
})
class Host {
  selected = signal(false);
  count = 0;
}

describe('Card (app-card)', () => {
  it('renders title/subtitle/body in a non-interactive card', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement.querySelector('#static');
    expect(el.querySelector('.app-card__title')?.textContent).toContain('Resumo');
    expect(el.querySelector('button')).toBeNull();
  });

  it('interactive card is a button, emits activated and reflects selected', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const btn: HTMLButtonElement = f.nativeElement.querySelector('#interactive button');
    btn.click();
    expect(f.componentInstance.count).toBe(1);
    f.componentInstance.selected.set(true);
    f.detectChanges();
    expect(btn.getAttribute('aria-current')).toBe('true');
    expect(btn.classList).toContain('app-card--selected');
  });
});
