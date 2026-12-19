import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, signal } from '@angular/core';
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
  /** "Tentar novamente" num aviso de falha (spec 003) */
  readonly retry = output<ChatMessage>();
  readonly openAudioCitation = output<{ audioId: string; atMs: number | null }>();

  /** Mensagem destacada (link "Abrir conversa" de Meus Documentos). */
  readonly highlightedId = signal<string | null>(null);
  private destaqueTimer: ReturnType<typeof setTimeout> | undefined;

  /** Rola até o início da mensagem e a destaca por alguns segundos. */
  scrollToMessage(id: string): void {
    this.highlightedId.set(id);
    clearTimeout(this.destaqueTimer);
    this.destaqueTimer = setTimeout(() => this.highlightedId.set(null), 4000);
    setTimeout(() => {
      const alvo = this.host.nativeElement.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
      const reduzir = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      alvo?.scrollIntoView({ block: 'start', behavior: reduzir ? 'auto' : 'smooth' });
    }, 50);
  }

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
