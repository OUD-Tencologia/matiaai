import { ChangeDetectionStrategy, Component, ElementRef, inject, input } from '@angular/core';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { Spinner } from '@shared/ui/spinner/spinner';
import { ChatMessage } from '../../data/chat.models';
import { MessageBubble } from '../message-bubble/message-bubble';

/** Lista rolável de mensagens, com o indicador de espera enquanto a IA responde. */
@Component({
  selector: 'app-message-list',
  imports: [MessageBubble, Skeleton, Spinner],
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

  /** Rola até a última mensagem (chamado pelo orquestrador depois de cada mudança). */
  scrollToBottom(): void {
    setTimeout(() => {
      const el = this.host.nativeElement;
      el.scrollTop = el.scrollHeight;
    }, 50);
  }
}
