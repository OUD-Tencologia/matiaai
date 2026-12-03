import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { Spinner } from '@shared/ui/spinner/spinner';
import { ChatMessage } from '../../data/chat.models';
import { MessageBubble } from '../message-bubble/message-bubble';

/** Lista rolável de mensagens, com o indicador de espera enquanto a IA responde. */
@Component({
  selector: 'app-message-list',
  imports: [MessageBubble, Button, Skeleton, Spinner],
  templateUrl: './message-list.html',
  styleUrl: './message-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageList {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly messages = input<ChatMessage[]>([]);
  readonly waiting = input(false);
  readonly waitingText = input('');
  readonly userName = input('Você');
  readonly userAvatar = input<string | null | undefined>(null);
  /** Quantas mensagens antigas ainda não foram carregadas. */
  readonly olderCount = input(0);
  readonly loadingOlder = input(false);
  readonly loadOlder = output<void>();
  /** Mensagem com geração de Word em andamento */
  readonly generatingId = input<string | null>(null);
  readonly generateWord = output<ChatMessage>();

  /** Mantém a posição de leitura depois de inserir mensagens antigas no topo. */
  keepPositionAfterPrepend(): void {
    const el = this.host.nativeElement;
    const distanciaDoFim = el.scrollHeight - el.scrollTop;
    setTimeout(() => (el.scrollTop = el.scrollHeight - distanciaDoFim));
  }

  /** Rola até a última mensagem (chamado pelo orquestrador depois de cada mudança). */
  scrollToBottom(): void {
    setTimeout(() => {
      const el = this.host.nativeElement;
      el.scrollTop = el.scrollHeight;
    }, 50);
  }
}
