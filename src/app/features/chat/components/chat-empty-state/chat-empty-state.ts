import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Card } from '@shared/ui/card/card';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { ConsultaItem } from '../../data/chat.models';
import { SnippetItem } from '../../data/snippet-lookup.service';
import { ShortcutChips } from '../shortcut-chips/shortcut-chips';

/** Tela inicial do chat: saudação, atalhos de peças e as conversas recentes. */
@Component({
  selector: 'app-chat-empty-state',
  imports: [Card, EmptyState, ShortcutChips],
  templateUrl: './chat-empty-state.html',
  styleUrl: './chat-empty-state.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatEmptyState {
  readonly recentes = input<ConsultaItem[]>([]);
  readonly pick = output<ConsultaItem>();
  readonly shortcuts = input<SnippetItem[]>([]);
  readonly useShortcut = output<SnippetItem>();
}
