import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { legalDocTypeLabel } from '@core/models';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { TextSnippet } from '../../data/text-snippet.models';

export type SnippetAction = 'copy' | 'edit' | 'duplicate' | 'delete';

/** Um texto pronto ou atalho: título, origem, prévia do conteúdo e ações. */
@Component({
  selector: 'app-snippet-card',
  imports: [Badge, Button],
  templateUrl: './snippet-card.html',
  styleUrl: './snippet-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SnippetCard {
  readonly snippet = input.required<TextSnippet>();
  /** Pode editar/excluir (item próprio, ou da plataforma para SUPER-ADMIN). */
  readonly canEdit = input(false);
  readonly busy = input(false);
  readonly action = output<SnippetAction>();

  protected readonly tipoPeca = computed(() => {
    const s = this.snippet();
    return s.kind === 'shortcut' && s.legal_doc_type ? legalDocTypeLabel(s.legal_doc_type) : null;
  });
}
