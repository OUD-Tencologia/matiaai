import {
  AfterContentChecked,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { AbstractControl } from '@angular/forms';
import { Subscription } from 'rxjs';
import { firstErrorMessage } from './validation-messages';

let nextId = 0;

/**
 * Campo de formulário do design system (spec 002 — `app-form-field`).
 * Projeta o input (pInputText, p-password, p-inputmask, select...) e padroniza rótulo,
 * indicação de obrigatório, ajuda e mensagem de erro (com aria-describedby / aria-invalid).
 */
@Component({
  selector: 'app-form-field',
  templateUrl: './form-field.html',
  styleUrl: './form-field.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormField implements AfterContentChecked {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly label = input<string>();
  readonly required = input(false, { transform: booleanAttribute });
  readonly hint = input<string>();
  readonly control = input<AbstractControl | null>(null);
  readonly errorMessages = input<Record<string, string>>({});
  readonly inputId = input<string>(`app-field-${nextId++}`);

  protected readonly hintId = computed(() => `${this.inputId()}-hint`);
  protected readonly errorId = computed(() => `${this.inputId()}-error`);

  /** Incrementado a cada mudança de estado do controle, para recalcular o erro (OnPush). */
  private readonly version = signal(0);

  protected readonly error = computed(() => {
    this.version();
    const c = this.control();
    if (!c || !(c.touched || c.dirty) || c.valid) return null;
    return firstErrorMessage(c.errors, this.errorMessages());
  });

  constructor() {
    let sub: Subscription | undefined;
    effect(() => {
      sub?.unsubscribe();
      const c = this.control();
      sub = c?.events.subscribe(() => this.version.update((v) => v + 1));
    });
    inject(DestroyRef).onDestroy(() => sub?.unsubscribe());
  }

  ngAfterContentChecked(): void {
    const el = this.host.nativeElement.querySelector<HTMLElement>(`#${CSS.escape(this.inputId())}`);
    if (!el) return;
    const ids = [this.hint() ? this.hintId() : null, this.error() ? this.errorId() : null].filter(Boolean);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
    if (this.error()) el.setAttribute('aria-invalid', 'true');
    else el.removeAttribute('aria-invalid');
    if (this.required()) el.setAttribute('aria-required', 'true');
  }
}
