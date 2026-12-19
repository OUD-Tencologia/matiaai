import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TextareaModule } from 'primeng/textarea';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { DocumentAttachment } from '../../data/document.models';
import { AttachmentChip } from '../attachment-chip/attachment-chip';
import { VoiceStatus } from '../../data/voice-input.service';
import { SnippetItem, SnippetLookupService } from '../../data/snippet-lookup.service';
import { SnippetPicker } from '../snippet-picker/snippet-picker';
import { AudioChip } from '../audio-chip/audio-chip';
import { AudioChipItem } from '../../data/audio-chip.models';
import { AUDIO_ACCEPT } from '@core/models';

/** "/termo" logo antes do cursor: "/" no início ou depois de espaço, até 40 caracteres, sem quebra de linha. */
const GATILHO = /(^|\s)\/([^\s/][^/\n]{0,39}|)$/;

/** Gatilho "/" ativo: onde começa a barra e o termo digitado. */
export function findSlashTrigger(texto: string, cursor: number): { start: number; query: string } | null {
  const m = texto.slice(0, cursor).match(GATILHO);
  if (!m || m.index === undefined) return null;
  return { start: m.index + m[1].length, query: m[2] };
}

/**
 * Área de digitação do chat: texto (várias linhas; Enter envia, Shift+Enter quebra a linha),
 * textos prontos ("/" ou botão), gravação de áudio, anexo de documento e chips dos anexos.
 */
@Component({
  selector: 'app-chat-composer',
  imports: [FormsModule, TextareaModule, Button, Spinner, AttachmentChip, SnippetPicker, AudioChip],
  templateUrl: './chat-composer.html',
  styleUrl: './chat-composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComposer {
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  private readonly textInput = viewChild.required<ElementRef<HTMLTextAreaElement>>('textInput');
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly snippets = inject(SnippetLookupService);
  /** Atalho de peça inserido pelo "/": a página guarda o tipo para mandar como dica. */
  readonly shortcutUsed = output<SnippetItem>();

  /** Texto da pergunta (two-way: `[(text)]`). */
  readonly text = model('');
  readonly attachments = input<DocumentAttachment[]>([]);
  /** Aguardando a resposta da IA. */
  readonly sending = input(false);
  readonly uploading = input(false);
  /** Estado da pergunta por voz e o texto parcial enquanto a pessoa fala. */
  readonly voiceStatus = input<VoiceStatus>('idle');
  readonly voiceInterim = input('');
  readonly dragActive = input(false);

  readonly send = output<void>();
  readonly toggleVoice = output<void>();
  /** Barra de gravação: volume recente (onda) e segundos gravados. */
  readonly voiceLevels = input<number[]>([]);
  readonly voiceElapsed = input(0);
  /** ✓ (ou Enter): para e usa o texto. */
  readonly voiceConfirm = output<void>();
  /** ✕ (ou Esc): descarta a gravação. */
  readonly voiceCancel = output<void>();
  readonly fileSelected = output<File>();
  readonly removeAttachment = output<DocumentAttachment>();
  readonly retryAttachment = output<DocumentAttachment>();
  /** Spec 007: áudios de prova da conversa (chips) */
  readonly audios = input<AudioChipItem[]>([]);
  readonly openAudio = output<AudioChipItem>();
  readonly dismissAudio = output<AudioChipItem>();
  /** Documentos e áudios (o tipo de cada arquivo decide o fluxo na página) */
  protected readonly accept = `.pdf,.txt,.png,.jpg,.jpeg,${AUDIO_ACCEPT}`;

  /** Seletor de textos prontos: aberto, termo digitado após "/", início da barra e opção ativa. */
  protected readonly pickerOpen = signal(false);
  protected readonly pickerQuery = signal('');
  protected readonly pickerActive = signal(0);
  private pickerStart = 0;
  protected readonly pickerItems = computed(() => (this.pickerOpen() && this.snippets.loaded() ? this.snippets.search(this.pickerQuery()) : []));
  /** Sem sugestão e já com espaço no termo, a pessoa provavelmente só está escrevendo: esconde. */
  protected readonly pickerVisible = computed(
    () => this.pickerOpen() && (this.pickerItems().length > 0 || !this.snippets.loaded() || !this.pickerQuery().includes(' ')),
  );

  protected readonly hasDocuments = computed(() =>
    this.attachments().some((d) => d.status === 'completo'),
  );
  protected readonly listening = computed(() => this.voiceStatus() === 'listening');
  protected readonly recording = computed(() => this.voiceStatus() !== 'idle');
  protected readonly tempo = computed(() => {
    const s = this.voiceElapsed();
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  });
  protected readonly transcribing = computed(() => this.voiceStatus() === 'transcribing');
  protected readonly blocked = computed(() => this.sending() || this.uploading() || this.voiceStatus() !== 'idle');
  protected readonly canSend = computed(() => !!this.text().trim() && !this.blocked());
  /** Enquanto ouve, o campo mostra o que já foi digitado + o que está sendo reconhecido. */
  protected readonly shownText = computed(() =>
    this.listening() && this.voiceInterim() ? [this.text().trim(), this.voiceInterim()].filter(Boolean).join(' ') : this.text(),
  );
  protected readonly placeholder = computed(() => {
    if (this.listening()) return 'Ouvindo… fale sua pergunta';
    if (this.transcribing()) return 'Transcrevendo o áudio…';
    return this.hasDocuments() ? 'Pergunte sobre o documento...' : 'Digite ou fale sua pergunta jurídica...';
  });

  constructor() {
    // Gravando: o foco vai para o ✓, então Enter conclui e Esc cancela sem pegar o mouse
    effect(() => {
      if (this.listening()) setTimeout(() => this.host.nativeElement.querySelector<HTMLButtonElement>('.rec-confirm button')?.focus());
    });
  }

  protected onRecKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.voiceCancel.emit();
    }
  }

  /** Coloca o cursor no fim do campo (ex.: depois de ditar a pergunta ou de usar um atalho). */
  focus(): void {
    const el = this.textInput().nativeElement;
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
      el.scrollTop = el.scrollHeight;
    });
  }

  protected submit(): void {
    if (this.canSend()) this.send.emit();
  }

  protected onInput(valor: string): void {
    this.text.set(valor);
    this.atualizarGatilho();
  }

  /** Abre/atualiza/fecha o seletor conforme o texto antes do cursor. */
  protected atualizarGatilho(): void {
    const el = this.textInput().nativeElement;
    const g = el.selectionStart === el.selectionEnd ? findSlashTrigger(el.value, el.selectionStart ?? el.value.length) : null;
    if (!g) {
      this.fecharSeletor();
      return;
    }
    this.snippets.ensureLoaded();
    if (!this.pickerOpen() || this.pickerQuery() !== g.query) this.pickerActive.set(0);
    this.pickerStart = g.start;
    this.pickerQuery.set(g.query);
    this.pickerOpen.set(true);
  }

  protected fecharSeletor(): void {
    this.pickerOpen.set(false);
    this.pickerQuery.set('');
    this.pickerActive.set(0);
  }

  protected onKeydown(e: KeyboardEvent): void {
    if (e.isComposing) return;
    if (this.pickerVisible()) {
      const n = this.pickerItems().length;
      if (e.key === 'ArrowDown' && n) {
        e.preventDefault();
        this.pickerActive.set((this.pickerActive() + 1) % n);
        return;
      }
      if (e.key === 'ArrowUp' && n) {
        e.preventDefault();
        this.pickerActive.set((this.pickerActive() - 1 + n) % n);
        return;
      }
      if ((e.key === 'Enter' || e.key === 'Tab') && n) {
        e.preventDefault();
        this.inserirTexto(this.pickerItems()[this.pickerActive()]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        this.fecharSeletor();
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      this.submit();
    }
  }

  /** Troca o "/termo" pelo conteúdo do texto pronto (variáveis preenchidas) e põe o cursor depois. */
  protected inserirTexto(item: SnippetItem | undefined): void {
    if (!item) return;
    const el = this.textInput().nativeElement;
    const texto = this.text();
    const fim = el.selectionStart ?? texto.length;
    const conteudo = this.snippets.render(item);
    const novo = texto.slice(0, this.pickerStart) + conteudo + texto.slice(fim);
    const cursor = this.pickerStart + conteudo.length;
    this.text.set(novo);
    this.fecharSeletor();
    if (item.kind === 'shortcut') this.shortcutUsed.emit(item);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  }

  /** Botão de textos prontos: escreve "/" no cursor e abre o seletor. */
  protected abrirSeletor(): void {
    const el = this.textInput().nativeElement;
    const texto = this.text();
    const ini = el.selectionStart ?? texto.length;
    const fimSel = el.selectionEnd ?? texto.length;
    const antes = texto.slice(0, ini);
    const barra = antes && !/\s$/.test(antes) ? ' /' : '/';
    this.text.set(antes + barra + texto.slice(fimSel));
    const cursor = ini + barra.length;
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
      this.atualizarGatilho();
    });
  }

  protected openFilePicker(): void {
    this.fileInput().nativeElement.click();
  }

  protected onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    for (const file of files) this.fileSelected.emit(file);
  }
}
