import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EmptyState } from './empty-state';

@Component({
  imports: [EmptyState],
  template: `<app-empty-state icon="pi pi-users" title="Nenhum usuário" message="Cadastre o primeiro usuário."><button empty-action>Novo</button></app-empty-state>`,
})
class Host {}

describe('EmptyState (app-empty-state)', () => {
  it('renders icon, title, message and action', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('.pi-users')).toBeTruthy();
    expect(el.querySelector('.app-empty__title')?.textContent).toContain('Nenhum usuário');
    expect(el.querySelector('.app-empty__message')?.textContent).toContain('Cadastre');
    expect(el.querySelector('.app-empty__action button')).toBeTruthy();
  });
});
