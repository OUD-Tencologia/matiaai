import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import axe from 'axe-core';
import { Button, ButtonSize, ButtonVariant } from './button';

@Component({
  imports: [Button],
  template: `
    <form (submit)="submits = submits + 1; $event.preventDefault()">
      <app-button
        [variant]="variant()"
        [size]="size()"
        [type]="type()"
        [loading]="loading()"
        [disabled]="disabled()"
        [icon]="icon()"
        [ariaLabel]="ariaLabel()"
        [fluid]="fluid()"
        (clicked)="clicks = clicks + 1"
        [style.width]="width()"
      >{{ label() }}</app-button>
    </form>
  `,
})
class Host {
  variant = signal<ButtonVariant>('primary');
  size = signal<ButtonSize>('md');
  type = signal<'button' | 'submit'>('button');
  loading = signal(false);
  disabled = signal(false);
  icon = signal<string | undefined>(undefined);
  ariaLabel = signal<string | undefined>(undefined);
  fluid = signal(false);
  width = signal<string | null>(null);
  label = signal('Salvar');
  clicks = 0;
  submits = 0;
}

describe('Button (app-button)', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Host] }).compileComponents();
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  const btn = (): HTMLButtonElement => fixture.nativeElement.querySelector('button');

  it('renders variant and size classes', () => {
    for (const v of ['primary', 'secondary', 'text', 'danger'] as ButtonVariant[]) {
      host.variant.set(v);
      fixture.detectChanges();
      expect(btn().classList).toContain(`app-button--${v}`);
    }
    for (const s of ['sm', 'md', 'lg'] as ButtonSize[]) {
      host.size.set(s);
      fixture.detectChanges();
      expect(btn().classList).toContain(`app-button--${s}`);
    }
  });

  it('emits clicked on click', () => {
    btn().click();
    expect(host.clicks).toBe(1);
  });

  it('ignores clicks inside the 400ms anti double-click window', () => {
    jasmine.clock().install();
    jasmine.clock().mockDate(new Date(2026, 10, 27, 10, 0, 0));
    btn().click();
    btn().click();
    expect(host.clicks).toBe(1);
    jasmine.clock().tick(450);
    btn().click();
    expect(host.clicks).toBe(2);
    jasmine.clock().uninstall();
  });

  it('blocks clicks while loading, shows a spinner and sets aria-busy', () => {
    host.loading.set(true);
    fixture.detectChanges();
    btn().click();
    expect(host.clicks).toBe(0);
    expect(btn().disabled).toBeTrue();
    expect(btn().getAttribute('aria-busy')).toBe('true');
    expect(btn().querySelector('.app-button__spinner')).toBeTruthy();
  });

  it('keeps its width when switching to loading', () => {
    const before = btn().getBoundingClientRect().width;
    host.loading.set(true);
    fixture.detectChanges();
    expect(btn().getBoundingClientRect().width).toBeCloseTo(before, 0);
  });

  it('does not emit clicked for type="submit" (the form submit handles it)', () => {
    host.type.set('submit');
    fixture.detectChanges();
    btn().click();
    expect(host.clicks).toBe(0);
    expect(host.submits).toBe(1);
  });

  it('blocks clicks when disabled', () => {
    host.disabled.set(true);
    fixture.detectChanges();
    btn().click();
    expect(host.clicks).toBe(0);
  });

  it('requires ariaLabel for the icon variant (dev error)', () => {
    host.variant.set('icon');
    host.icon.set('pi pi-trash');
    host.label.set('');
    expect(() => fixture.detectChanges()).toThrowError(/ariaLabel/);
  });

  it('uses ariaLabel as accessible name and tooltip for the icon variant', () => {
    host.variant.set('icon');
    host.icon.set('pi pi-trash');
    host.ariaLabel.set('Excluir usuário');
    host.label.set('');
    fixture.detectChanges();
    expect(btn().getAttribute('aria-label')).toBe('Excluir usuário');
    expect(btn().getAttribute('title')).toBe('Excluir usuário');
  });

  it('truncates a long label and exposes the full text as tooltip on hover', () => {
    host.label.set('Gerar documento completo em Word com o papel timbrado do escritório');
    host.width.set('120px');
    fixture.detectChanges();
    btn().dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();
    expect(btn().getAttribute('title')).toBe(host.label());
  });

  it('exposes aria-pressed for toggle buttons', () => {
    expect(btn().hasAttribute('aria-pressed')).toBeFalse();
  });

  it('has no axe violations', async () => {
    host.variant.set('icon');
    host.icon.set('pi pi-plus');
    host.ariaLabel.set('Adicionar');
    host.label.set('');
    fixture.detectChanges();
    const result = await axe.run(fixture.nativeElement, { rules: { region: { enabled: false } } });
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
