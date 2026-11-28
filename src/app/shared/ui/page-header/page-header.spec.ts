import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeader } from './page-header';

@Component({
  imports: [PageHeader],
  template: `<app-page-header title="Usuários" subtitle="Gerencie o acesso" [breadcrumbs]="[{ label: 'Admin', link: '/matia' }, { label: 'Usuários' }]">
    <button page-actions id="acao">Novo</button>
  </app-page-header>`,
})
class Host {}

describe('PageHeader (app-page-header)', () => {
  it('renders title as h1, subtitle, breadcrumbs and actions slot', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const el: HTMLElement = f.nativeElement;
    expect(el.querySelector('h1')?.textContent).toContain('Usuários');
    expect(el.querySelector('h1')?.getAttribute('title')).toBe('Usuários');
    expect(el.querySelector('.app-page-header__subtitle')?.textContent).toContain('Gerencie');
    expect(el.querySelectorAll('nav li').length).toBe(2);
    expect(el.querySelector('nav [aria-current="page"]')?.textContent).toContain('Usuários');
    expect(el.querySelector('.app-page-header__actions #acao')).toBeTruthy();
  });
});
