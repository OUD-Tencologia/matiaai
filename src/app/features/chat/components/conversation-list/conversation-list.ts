import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { Conversation } from '@core/conversations/conversation.models';

/** Gaveta lateral com o histórico de conversas: busca, favoritas, paginação e ações por item. */
@Component({
  selector: 'app-conversation-list',
  imports: [FormsModule, InputTextModule, Button, Card, Skeleton, EmptyState],
  templateUrl: './conversation-list.html',
  styleUrl: './conversation-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConversationList {
  readonly open = input(false);
  readonly loading = input(false);
  readonly loadingMore = input(false);
  readonly conversations = input<Conversation[]>([]);
  readonly total = input(0);
  readonly selectedId = input<string | null>(null);

  /** Texto da busca e filtro de favoritas (two-way). */
  readonly query = model('');
  readonly onlyFavorites = model(false);

  readonly closed = output<void>();
  readonly selected = output<Conversation>();
  readonly loadMore = output<void>();
  readonly toggleFavorite = output<Conversation>();
  readonly removed = output<Conversation>();

  protected formatarData(data: string | null): string {
    if (!data) return '';
    const d = new Date(data);
    const hoje = new Date();
    if (d.toDateString() === hoje.toDateString()) {
      return `Hoje, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    }
    return d.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
      ...(d.getFullYear() !== hoje.getFullYear() ? { year: 'numeric' } : {}),
    });
  }
}
