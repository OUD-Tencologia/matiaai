import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { CompanyData } from '../../data/company.models';
import { formatarPlano, planoSeverity } from '../../data/company-options';

/** Painel lateral com os detalhes da empresa selecionada. */
@Component({
  selector: 'app-company-detail-panel',
  imports: [FormsModule, ToggleSwitchModule, Avatar, Badge, Button, Card, EmptyState],
  templateUrl: './company-detail-panel.html',
  styleUrl: './company-detail-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyDetailPanel {
  readonly company = input<CompanyData | null>(null);

  readonly edit = output<CompanyData>();
  readonly toggleActive = output<CompanyData>();
  readonly removed = output<CompanyData>();

  protected readonly formatarPlano = formatarPlano;
  protected readonly planoSeverity = planoSeverity;
}
