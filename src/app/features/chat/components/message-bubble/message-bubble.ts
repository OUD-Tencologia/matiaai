import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { MarkdownPipe } from '@shared/pipes/markdown-pipe';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Button } from '@shared/ui/button/button';
import { DocumentCard } from '../document-card/document-card';
import { ChatMessage } from '../../data/chat.models';

/** Uma mensagem do chat: texto (markdown na resposta da IA), documento gerado e fontes. */
@Component({
  selector: 'app-message-bubble',
  imports: [SlicePipe, TooltipModule, MarkdownPipe, Avatar, Button, DocumentCard],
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
  /** Geração de Word em andamento para esta mensagem */
  readonly generating = input(false);

  /** "Gerar Word" (spec 001): só em respostas da IA já salvas e que não são a oferta curta. */
  readonly generateWord = output<ChatMessage>();

  /** "Tentar novamente" num aviso de falha: reenvia o mesmo envio (mesma chave). */
  readonly retry = output<ChatMessage>();

  protected readonly podeGerarWord = computed(() => {
    const m = this.message();
    return m.role === 'assistant' && !!m.id && m.kind !== 'docx_offer' && !!m.content?.trim();
  });
}
