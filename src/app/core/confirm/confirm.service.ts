import { Injectable, inject } from '@angular/core';
import { Confirmation, ConfirmationService } from 'primeng/api';

/** Opções de confirmação (data-model.md — ConfirmOptions). */
export interface ConfirmOptions {
  title: string;
  message: string;
  acceptLabel?: string;
  rejectLabel?: string;
  /** Ação destrutiva: botão "perigo", ícone de alerta e foco inicial em "Cancelar". */
  danger?: boolean;
}

const DANGER_FLAG = 'app-confirm--danger';

/**
 * Ponto único para pedir confirmação ao usuário (spec 002 — FR-008).
 * O diálogo é renderizado uma única vez em app.html.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly primeng = inject(ConfirmationService);

  confirm(options: ConfirmOptions): Promise<boolean> {
    const danger = options.danger ?? false;
    return new Promise<boolean>((resolve) => {
      this.primeng.confirm({
        header: options.title,
        message: options.message,
        acceptLabel: options.acceptLabel ?? 'Confirmar',
        rejectLabel: options.rejectLabel ?? 'Cancelar',
        icon: danger ? 'pi pi-exclamation-triangle' : 'pi pi-question-circle',
        defaultFocus: danger ? 'reject' : 'accept',
        acceptButtonStyleClass: danger ? DANGER_FLAG : undefined,
        closeOnEscape: true,
        accept: () => resolve(true),
        reject: () => resolve(false),
      });
    });
  }

  /** "Excluir {label}? Esta ação não pode ser desfeita." */
  confirmDelete(label: string): Promise<boolean> {
    return this.confirm({
      title: 'Confirmar exclusão',
      message: `Excluir ${label}? Esta ação não pode ser desfeita.`,
      acceptLabel: 'Excluir',
      danger: true,
    });
  }

  /** Usado pelo template do diálogo para escolher a variante do botão de confirmação. */
  isDanger(confirmation: Confirmation | undefined): boolean {
    return confirmation?.acceptButtonStyleClass === DANGER_FLAG;
  }
}
