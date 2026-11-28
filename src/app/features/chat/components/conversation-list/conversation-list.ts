import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { Conversation } from '../../data/conversation.models';

/** Gaveta lateral com o histórico de conversas do usuário. */
@Component({
  selector: 'app-conversation-list',
  imports: [Button, Card, Skeleton, EmptyState],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversationList {
  readonly open = input(false);
  readonly loading = input(false);
  readonly conversations = input<Conversation[]>([]);
  readonly selectedId = input<string | null>(null);

  readonly closed = output<void>();
  readonly selected = output<Conversation>();

  protected formatarData(data: string): string {
    return new Date(data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }
}
