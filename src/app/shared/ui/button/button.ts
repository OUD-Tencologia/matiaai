import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  booleanAttribute,
  computed,
  input,
  isDevMode,
  output,
  signal,
  viewChild,
} from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'text' | 'danger' | 'icon';
export type ButtonSize = 'sm' | 'md' | 'lg';

const DOUBLE_CLICK_WINDOW_MS = 400;

/**
 * Botão do design system (spec 002 — contracts/ui-components.md `app-button`).
 * Regra: com `type="submit"` não há `(clicked)`; o envio é feito pelo `(ngSubmit)` do formulário.
 */
@Component({
  selector: 'app-button',
  templateUrl: './button.html',
  styleUrl: './button.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-button-host',
    '[class.app-button-host--fluid]': 'fluid()',
  },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly type = input<'button' | 'submit' | 'reset'>('button');
  readonly icon = input<string | undefined>(undefined);
  readonly iconPos = input<'left' | 'right'>('left');
  readonly loading = input(false, { transform: booleanAttribute });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly fluid = input(false, { transform: booleanAttribute });
  readonly ariaLabel = input<string | undefined>(undefined);
  readonly tooltip = input<string | undefined>(undefined);
  /** Botão de alternância (chips/filtros): vira `aria-pressed` e o estilo "ativo". */
  readonly pressed = input<boolean | undefined>(undefined);

  readonly clicked = output<MouseEvent>();

  private readonly labelEl = viewChild<ElementRef<HTMLElement>>('label');
  private readonly overflowTitle = signal<string | null>(null);
  private lastClickAt = 0;

  protected readonly isDisabled = computed(() => this.disabled() || this.loading());

  protected readonly classes = computed(() => [
    'app-button',
    `app-button--${this.variant()}`,
    `app-button--${this.size()}`,
    this.loading() ? 'app-button--loading' : '',
    this.pressed() ? 'app-button--pressed' : '',
  ]);

  protected readonly title = computed(
    () =>
      this.tooltip() ??
      (this.variant() === 'icon' ? this.ariaLabel() : undefined) ??
      this.overflowTitle() ??
      null,
  );

  ngOnChanges(): void {
    if (isDevMode() && this.variant() === 'icon' && !this.ariaLabel()) {
      throw new Error('[app-button] A variante "icon" exige o input ariaLabel (acessibilidade).');
    }
  }

  protected onClick(event: MouseEvent): void {
    const now = Date.now();
    const tooSoon = now - this.lastClickAt < DOUBLE_CLICK_WINDOW_MS;
    if (this.isDisabled() || tooSoon) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    this.lastClickAt = now;
    if (this.type() !== 'submit') {
      this.clicked.emit(event);
    }
  }

  /** Mostra o texto completo como tooltip quando o rótulo está truncado. */
  protected onMouseEnter(): void {
    const el = this.labelEl()?.nativeElement;
    if (!el) return;
    const truncated = el.scrollWidth > el.clientWidth;
    this.overflowTitle.set(truncated ? (el.textContent ?? '').trim() : null);
  }
}
