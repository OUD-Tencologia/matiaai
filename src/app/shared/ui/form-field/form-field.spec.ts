import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField } from './form-field';

@Component({
  imports: [FormField, ReactiveFormsModule],
  template: `
    <app-form-field label="E-mail" inputId="email" required hint="Use o e-mail corporativo" [control]="ctrl" [errorMessages]="overrides">
      <input id="email" [formControl]="ctrl" />
    </app-form-field>
  `,
})
class Host {
  ctrl = new FormControl('', [Validators.required, Validators.email]);
  overrides: Record<string, string> = {};
}

describe('FormField (app-form-field)', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const el = (sel: string) => fixture.nativeElement.querySelector(sel) as HTMLElement | null;

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders label linked to the input and the required marker', () => {
    expect(el('label')?.getAttribute('for')).toBe('email');
    expect(el('.app-field__required')).toBeTruthy();
    expect(el('input')?.getAttribute('aria-required')).toBe('true');
  });

  it('shows the hint and links it via aria-describedby', () => {
    expect(el('.app-field__hint')?.textContent).toContain('corporativo');
    expect(el('input')?.getAttribute('aria-describedby')).toBe('email-hint');
  });

  it('does not show errors before the control is touched', () => {
    expect(el('.app-field__error')).toBeNull();
  });

  it('shows the default message per validator after touch and marks aria-invalid', () => {
    host.ctrl.markAsTouched();
    fixture.detectChanges();
    expect(el('.app-field__error')?.textContent).toContain('Campo obrigatório.');
    expect(el('input')?.getAttribute('aria-invalid')).toBe('true');
    expect(el('input')?.getAttribute('aria-describedby')).toContain('email-error');

    host.ctrl.setValue('nao-e-email');
    fixture.detectChanges();
    expect(el('.app-field__error')?.textContent).toContain('Informe um e-mail válido.');

    host.ctrl.setValue('a@b.com');
    fixture.detectChanges();
    expect(el('.app-field__error')).toBeNull();
    expect(el('input')?.hasAttribute('aria-invalid')).toBeFalse();
  });

  it('errorMessages overrides the default message', () => {
    host.overrides = { required: 'Informe seu e-mail.' };
    fixture.detectChanges();
    host.ctrl.markAsTouched();
    fixture.detectChanges();
    expect(el('.app-field__error')?.textContent).toContain('Informe seu e-mail.');
  });
});
