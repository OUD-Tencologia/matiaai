import { TestBed } from '@angular/core/testing';
import { Spinner } from './spinner';

describe('Spinner (app-spinner)', () => {
  it('exposes role=status with an accessible label', () => {
    const f = TestBed.createComponent(Spinner);
    f.componentRef.setInput('label', 'Carregando usuários');
    f.detectChanges();
    const el: HTMLElement = f.nativeElement.querySelector('[role="status"]');
    expect(el.textContent).toContain('Carregando usuários');
  });
});
