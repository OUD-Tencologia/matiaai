import { parseTimestamp } from '@core/models';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal } from '@angular/core';
import { SlicePipe } from '@angular/common';
import { TooltipModule } from 'primeng/tooltip';
import { MarkdownPipe } from '@shared/pipes/markdown-pipe';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Button } from '@shared/ui/button/button';
import { Badge, type BadgeSeverity } from '@shared/ui/badge/badge';
import { DocumentCard } from '../document-card/document-card';
import { ChatMessage } from '../../data/chat.models';

/** Uma mensagem do chat: texto (markdown na resposta da IA), documento gerado e fontes. */
export interface BaseJuridica {
  rotulo: 'forte' | 'parcial' | 'insuficiente';
  severity: BadgeSeverity;
  dica: string;
}

const FORTE: BaseJuridica = {
  rotulo: 'forte',
  severity: 'success',
  dica: 'A resposta se apoia em normas encontradas na base, com boa correspondência à pergunta.',
};
const PARCIAL: BaseJuridica = {
  rotulo: 'parcial',
  severity: 'warn',
  dica: 'Parte das fontes corresponde à pergunta. Confira os artigos citados antes de usar.',
};
const INSUFICIENTE: BaseJuridica = {
  rotulo: 'insuficiente',
  severity: 'danger',
  dica: 'Não foram encontradas normas suficientes na base. Informe a lei, o artigo ou o tema com mais detalhes.',
};

/** Valores do RAG (validation_status e risk_level) para o nível do selo. */
const NIVEL_POR_VALOR: Record<string, BaseJuridica> = {
  aprovada: FORTE, baixo: FORTE, low: FORTE,
  pendente: PARCIAL, medio: PARCIAL, medium: PARCIAL,
  rejeitada: INSUFICIENTE, alto: INSUFICIENTE, high: INSUFICIENTE,
};

const normalizar = (v: string | null | undefined): string =>
  (v ?? '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

@Component({
  selector: 'app-message-bubble',
  imports: [SlicePipe, TooltipModule, MarkdownPipe, Avatar, Button, Badge, DocumentCard],
  templateUrl: './message-bubble.html',
  styleUrl: './message-bubble.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.user]': "message().role === 'user'",
    '[class.ai]': "message().role === 'assistant'",
    '[class.is-failure]': '!!message().failure',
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

  /** "Verificar novamente"/"Tentar novamente" num aviso de falha: reenvia o mesmo envio (mesma chave). */
  readonly retry = output<ChatMessage>();
  /** Spec 007: clique numa citação de áudio (abre o painel e toca do ponto) */
  readonly openAudioCitation = output<{ audioId: string; atMs: number | null }>();
  protected readonly msDe = parseTimestamp;

  /** Segundos que faltam para poder tentar de novo (Retry-After). Só conta; nunca reenvia sozinho. */
  protected readonly restante = signal(0);

  protected readonly rotuloFalha = computed(() => {
    switch (this.message().failure?.state) {
      case 'verificar': return 'Precisa de verificação';
      case 'aguardar': return 'Indisponível no momento';
      case 'falhou': return 'Não processada';
      default: return '';
    }
  });

  protected readonly rotuloReenvio = computed(() =>
    this.message().failure?.state === 'verificar' ? 'Verificar novamente' : 'Tentar novamente',
  );

  constructor() {
    let timer: ReturnType<typeof setInterval> | undefined;
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    effect(() => {
      const espera = this.message().failure?.retryAfterSeconds ?? 0;
      clearInterval(timer);
      this.restante.set(espera);
      if (espera <= 0) return;
      timer = setInterval(() => {
        this.restante.update((n) => Math.max(0, n - 1));
        if (this.restante() === 0) clearInterval(timer);
      }, 1000);
    });
  }

  /**
   * Selo "Base jurídica" a partir da validação do RAG (aprovada/pendente/rejeitada) ou, sem ela,
   * do nível de risco (baixo/médio/alto). Valor desconhecido = sem selo.
   */
  protected readonly baseJuridica = computed<BaseJuridica | null>(() => {
    const m = this.message();
    return NIVEL_POR_VALOR[normalizar(m.validation_status)] ?? NIVEL_POR_VALOR[normalizar(m.risk_level)] ?? null;
  });

  /** "p. 2" ou "p. 2–3" de uma fonte documental. */
  protected paginas(f: { page_start?: number | null; page_end?: number | null }): string | null {
    if (f.page_start == null) return null;
    return f.page_end != null && f.page_end !== f.page_start ? `p. ${f.page_start}–${f.page_end}` : `p. ${f.page_start}`;
  }

  protected readonly podeGerarWord = computed(() => {
    const m = this.message();
    return m.role === 'assistant' && !!m.id && m.kind !== 'docx_offer' && !!m.content?.trim();
  });
}
