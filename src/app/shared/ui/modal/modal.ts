import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  effect,
  inject,
  input,
  model,
  output,
  untracked,
} from '@angular/core';
import { ConfirmService } from '@core/confirm/confirm.service';
import { Button } from '@shared/ui/button/button';
import { DialogModule } from 'primeng/dialog';

export type ModalSize = 'sm' | 'md' | 'lg';

let nextId = 0;

/**
 * Modal do design system (spec 002 — contracts/ui-components.md `app-modal`).
 * Encapsula o p-dialog (foco preso, máscara, empilhamento) com estrutura e comportamento padrão.
 * Conteúdo: corpo = conteúdo padrão; ações = elemento com atributo `modal-footer`.
 */
@Component({
  selector: 'app-modal',
  imports: [DialogModule, Button],
  templateUrl: './modal.html',
  styleUrl: './modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Modal {
  private readonly confirmService = inject(ConfirmService);

  readonly visible = model(false);
  readonly title = input.required<string>();
  readonly size = input<ModalSize>('md');
  readonly dismissable = input(true, { transform: booleanAttribute });
  readonly dirty = input(false, { transform: booleanAttribute });
  readonly loading = input(false, { transform: booleanAttribute });

  readonly closed = output<void>();

  protected readonly titleId = `app-modal-title-${nextId++}`;
  private returnFocusTo: HTMLElement | null = null;
  private confirming = false;

  constructor() {
    // Guarda quem abriu o modal antes de o p-dialog mover o foco, para devolvê-lo ao fechar.
    effect(() => {
      if (this.visible()) untracked(() => this.rememberOpener());
    });
  }

  /**
   * O p-dialog pede para fechar (Esc no modal do topo ou clique na máscara).
   * Sem alterações: fecha. Com alterações: pede confirmação. Não "dismissable": ignora.
   */
  protected onVisibleChange(value: boolean): void {
    if (value || !this.dismissable()) return;
    void this.requestClose();
  }

  private rememberOpener(): void {
    if (!this.returnFocusTo) {
      const active = document.activeElement;
      this.returnFocusTo = active instanceof HTMLElement ? active : null;
    }
  }

  async requestClose(): Promise<void> {
    if (this.confirming) return;
    if (this.dirty()) {
      this.confirming = true;
      const discard = await this.confirmService.confirm({
        title: 'Descartar alterações?',
        message: 'As alterações feitas neste formulário serão perdidas.',
        acceptLabel: 'Descartar',
        rejectLabel: 'Continuar editando',
        danger: true,
      });
      this.confirming = false;
      if (!discard) return;
    }
    this.close();
  }

  protected onHide(): void {
    const target = this.returnFocusTo;
    this.returnFocusTo = null;
    if (target && document.contains(target)) {
      target.focus();
    }
  }

  private close(): void {
    if (!this.visible()) return;
    this.visible.set(false);
    this.closed.emit();
  }
}
