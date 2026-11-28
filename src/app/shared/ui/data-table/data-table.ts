import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, booleanAttribute, computed, contentChildren, input, output } from '@angular/core';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { TableModule } from 'primeng/table';
import { CellDirective } from './cell.directive';

export interface DataTableColumn {
  field: string;
  header: string;
  sortable?: boolean;
  width?: string;
  align?: 'left' | 'center' | 'right';
}

/**
 * Tabela do design system (spec 002 — `app-data-table`): encapsula o p-table com colunas por
 * configuração, templates de célula (`appCell`), esqueleto de carregamento e estado vazio.
 */
@Component({
  selector: 'app-data-table',
  imports: [TableModule, NgTemplateOutlet, EmptyState, Skeleton],
  templateUrl: './data-table.html',
  styleUrl: './data-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataTable<T extends object = Record<string, unknown>> {
  readonly rows = input<T[]>([]);
  readonly columns = input.required<DataTableColumn[]>();
  readonly loading = input(false);
  readonly paginator = input<boolean | undefined>(undefined);
  readonly pageSize = input(10);
  readonly emptyTitle = input('Nenhum registro encontrado');
  readonly emptyMessage = input<string>();
  readonly emptyIcon = input('pi pi-inbox');
  readonly trackBy = input<string>('id');
  readonly caption = input<string>();
  /** Linhas clicáveis (mestre-detalhe): foco por Tab, Enter/Espaço seleciona, emite `rowClick`. */
  readonly selectable = input(false, { transform: booleanAttribute });
  /** Valor de `trackBy` da linha selecionada (destacada e com `aria-selected`). */
  readonly selectedKey = input<unknown>(null);
  readonly rowClick = output<T>();

  private readonly cells = contentChildren(CellDirective);

  protected readonly cellMap = computed(() => {
    const map = new Map<string, CellDirective<T>>();
    for (const c of this.cells()) map.set(c.field(), c as CellDirective<T>);
    return map;
  });

  protected readonly showPaginator = computed(() => this.paginator() ?? this.rows().length > this.pageSize());
  protected readonly skeletonRows = computed(() => Array.from({ length: Math.min(this.pageSize(), 5) }));

  protected isSelected(row: T): boolean {
    return this.selectable() && this.selectedKey() != null && this.value(row, this.trackBy()) === this.selectedKey();
  }

  protected activate(row: T, event?: Event): void {
    if (!this.selectable()) return;
    event?.preventDefault();
    this.rowClick.emit(row);
  }

  protected value(row: T, field: string): unknown {
    return (row as Record<string, unknown>)[field];
  }
}
