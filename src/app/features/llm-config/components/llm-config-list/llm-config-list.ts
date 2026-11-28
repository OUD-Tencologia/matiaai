import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Badge } from '@shared/ui/badge/badge';
import { Card } from '@shared/ui/card/card';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { LlmConfigModel } from '../../data/llm-config.models';
import { providerLogo } from '../../data/llm-options';

/** Lista de modelos de IA configurados (cartões selecionáveis). */
@Component({
  selector: 'app-llm-config-list',
  imports: [Badge, Card, EmptyState, Skeleton],
  templateUrl: './llm-config-list.html',
  styleUrl: './llm-config-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LlmConfigList {
  readonly models = input<LlmConfigModel[]>([]);
  readonly loading = input(false);
  readonly selectedId = input<string | null>(null);
  readonly selected = output<LlmConfigModel>();

  protected logo(m: LlmConfigModel) {
    return providerLogo(m.provider);
  }
}
