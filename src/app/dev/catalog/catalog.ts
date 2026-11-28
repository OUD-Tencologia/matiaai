import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Modal, ModalSize } from '@shared/ui/modal/modal';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Card } from '@shared/ui/card/card';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { Spinner } from '@shared/ui/spinner/spinner';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from '@shared/ui/button/button';

/**
 * Catálogo do design system (somente em desenvolvimento — rota /dev/catalog).
 * Cada componente de shared/ui ganha aqui uma seção com todas as variantes, tamanhos e estados.
 */
@Component({
  selector: 'app-catalog',
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
  imports: [Button, Modal, ReactiveFormsModule, InputTextModule, FormField, PageHeader, Card, Badge, EmptyState, Skeleton, Spinner, Avatar, DataTable, CellDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Catalog {
  protected readonly sections = [
    { id: 'tokens', label: 'Tokens' },
    { id: 'button', label: 'Botão' },
    { id: 'modal', label: 'Modal' },
    { id: 'confirm', label: 'Confirmação e notificação' },
    { id: 'form-field', label: 'Campo de formulário' },
    { id: 'page-header', label: 'Cabeçalho de página' },
    { id: 'card', label: 'Card' },
    { id: 'badge', label: 'Etiqueta' },
    { id: 'table', label: 'Tabela' },
    { id: 'feedback', label: 'Vazio e carregamento' },
    { id: 'avatar', label: 'Avatar' },
  ];

  protected readonly email = new FormControl('', [Validators.required, Validators.email]);
  protected readonly severities = ['success', 'warn', 'danger', 'info', 'accent', 'neutral'] as const;
  protected readonly selectedCard = signal(1);
  protected readonly tableLoading = signal(false);
  protected readonly tableColumns: DataTableColumn[] = [
    { field: 'nome', header: 'Nome', sortable: true },
    { field: 'empresa', header: 'Empresa', sortable: true },
    { field: 'status', header: 'Status', align: 'center' },
  ];
  protected readonly tableRows = [
    { id: '1', nome: 'Ana Souza', empresa: 'Silva Advocacia', status: 'ativo' },
    { id: '2', nome: 'Carlos Silva', empresa: 'Amaral e Associados', status: 'inativo' },
    { id: '3', nome: 'Beatriz Lima', empresa: 'Silva Advocacia', status: 'ativo' },
  ];

  private readonly confirmService = inject(ConfirmService);
  private readonly notify = inject(NotificationService);
  protected readonly modalSizes: ModalSize[] = ['sm', 'md', 'lg'];
  protected readonly openSize = signal<ModalSize | null>(null);
  protected readonly dirtyOpen = signal(false);
  protected readonly dirtyText = signal('');
  protected readonly loadingOpen = signal(false);

  protected async confirmar(danger: boolean): Promise<void> {
    const ok = danger
      ? await this.confirmService.confirmDelete('o usuário Ana Souza')
      : await this.confirmService.confirm({ title: 'Publicar alterações?', message: 'As alterações ficarão visíveis para toda a equipe.' });
    this.notify.info(ok ? 'Confirmado' : 'Cancelado');
  }

  protected notificar(type: 'success' | 'info' | 'warn' | 'error'): void {
    this.notify[type](`Exemplo de notificação do tipo "${type}".`);
  }

  protected readonly variants = ['primary', 'secondary', 'text', 'danger'] as const;
  protected readonly sizes = ['sm', 'md', 'lg'] as const;
  protected readonly demoLoading = signal(false);

  protected simulate(): void {
    this.demoLoading.set(true);
    setTimeout(() => this.demoLoading.set(false), 1500);
  }
}
