import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { ProfileData } from '../../data/profile.models';

/** Tabela de usuários cadastrados (já filtrada pela página). */
@Component({
  selector: 'app-user-list',
  imports: [Avatar, Badge, Button, Card, CellDirective, DataTable],
  templateUrl: './user-list.html',
  styleUrl: './user-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserList {
  readonly users = input<ProfileData[]>([]);
  readonly loading = input(false);
  readonly selectedId = input<string | null>(null);
  /** Nome da empresa por id. */
  readonly companyNames = input<Record<string, string>>({});

  readonly selected = output<ProfileData>();
  readonly removed = output<ProfileData>();
  readonly create = output<void>();

  readonly colunas: DataTableColumn[] = [
    { field: 'nome', header: 'Usuário' },
    { field: 'role', header: 'Perfil' },
    { field: 'empresa_id', header: 'Empresa' },
    { field: 'area_juridica', header: 'Área jurídica' },
    { field: 'status', header: 'Status' },
    { field: 'acoes', header: 'Ações', align: 'right', width: '6rem' },
  ];

  protected nomeEmpresa(id?: string): string {
    if (!id) return 'Não informada';
    return this.companyNames()[id] ?? 'Empresa não encontrada';
  }
}
