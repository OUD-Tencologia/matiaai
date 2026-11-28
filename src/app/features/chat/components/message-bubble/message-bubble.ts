import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { MarkdownPipe } from '@shared/pipes/markdown-pipe';
import { Avatar } from '@shared/ui/avatar/avatar';
import { ChatMessage } from '../../data/chat.models';

/** Uma mensagem do chat: texto (markdown na resposta da IA), documento gerado e fontes. */
@Component({
  selector: 'app-message-bubble',
  imports: [SlicePipe, TooltipModule, MarkdownPipe, Avatar],
  templateUrl: './message-bubble.html',
  styleUrl: './message-bubble.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.user]': "message().role === 'user'",
    '[class.ai]': "message().role === 'assistant'",
  },
})
export class MessageBubble {
  readonly message = input.required<ChatMessage>();
  readonly userName = input('Você');
  readonly userAvatar = input<string | null | undefined>(null);
}
