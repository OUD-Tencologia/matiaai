import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { CompanyData } from '../../data/company.models';
import { formatarPlano, planoSeverity } from '../../data/company-options';

/** Tabela de empresas cadastradas (já filtrada pela página). */
@Component({
  selector: 'app-company-list',
  imports: [Avatar, Badge, Button, Card, CellDirective, DataTable],
  templateUrl: './company-list.html',
  styleUrl: './company-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyList {
  readonly companies = input<CompanyData[]>([]);
  readonly loading = input(false);
  readonly selectedId = input<string | null | undefined>(null);

  readonly selected = output<CompanyData>();
  readonly edit = output<CompanyData>();
  readonly toggleActive = output<CompanyData>();
  readonly create = output<void>();

  protected readonly formatarPlano = formatarPlano;
  protected readonly planoSeverity = planoSeverity;

  readonly colunas: DataTableColumn[] = [
    { field: 'name', header: 'Empresa' },
    { field: 'plano', header: 'Plano' },
    { field: 'active', header: 'Status' },
    { field: 'usuarios_count', header: 'Usuários', align: 'right' },
    { field: 'consulta_mes', header: 'Consultas/mês', align: 'right' },
    { field: 'acoes', header: 'Ações', align: 'right', width: '6rem' },
  ];
}
