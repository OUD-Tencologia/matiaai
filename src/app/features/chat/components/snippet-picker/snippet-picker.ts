import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, output } from '@angular/core';
import { SnippetItem } from '../../data/snippet-lookup.service';

/**
 * Lista de sugestões ao digitar "/" no campo do chat. Só apresenta: o teclado (setas, Enter, Esc)
 * é tratado pelo campo, que continua com o foco (padrão combobox do WAI-ARIA).
 */
@Component({
  selector: 'app-snippet-picker',
  templateUrl: './snippet-picker.html',
  styleUrl: './snippet-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SnippetPicker {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly items = input<SnippetItem[]>([]);
  readonly active = input(0);
  readonly query = input('');
  readonly listId = input('snippet-picker-list');
  readonly loading = input(false);

  readonly pick = output<SnippetItem>();
  readonly hover = output<number>();

  constructor() {
    // Mantém a opção ativa visível ao navegar com as setas
    effect(() => {
      const i = this.active();
      queueMicrotask(() => this.host.nativeElement.querySelector(`#${this.listId()}-opt-${i}`)?.scrollIntoView({ block: 'nearest' }));
    });
  }

  protected optionId(i: number): string {
    return `${this.listId()}-opt-${i}`;
  }
}
