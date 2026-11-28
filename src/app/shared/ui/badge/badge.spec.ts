import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Badge } from './badge';

@Component({ imports: [Badge], template: `<app-badge severity="success" size="sm" tooltip="Ativo desde 2024">Ativo</app-badge>` })
class Host {}

describe('Badge (app-badge)', () => {
  it('applies severity and size classes and tooltip', () => {
    const f = TestBed.createComponent(Host);
    f.detectChanges();
    const span: HTMLElement = f.nativeElement.querySelector('.app-badge');
    expect(span.classList).toContain('app-badge--success');
    expect(span.classList).toContain('app-badge--sm');
    expect(span.textContent).toContain('Ativo');
    expect(f.nativeElement.querySelector('app-badge').getAttribute('title')).toBe('Ativo desde 2024');
  });
});
