import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { DocumentAttachment } from '../../data/document.models';
import { AttachmentChip } from '../attachment-chip/attachment-chip';
import { VoiceStatus } from '../../data/voice-input.service';

/** Área de digitação do chat: texto, gravação de áudio, anexo de documento e chips dos anexos. */
@Component({
  selector: 'app-chat-composer',
  imports: [FormsModule, InputTextModule, Button, Spinner, AttachmentChip],
  templateUrl: './chat-composer.html',
  styleUrl: './chat-composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComposer {
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');
  private readonly textInput = viewChild.required<ElementRef<HTMLInputElement>>('textInput');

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
  readonly fileSelected = output<File>();
  readonly removeAttachment = output<DocumentAttachment>();

  protected readonly hasDocuments = computed(() =>
    this.attachments().some((d) => d.status === 'completo'),
  );
  protected readonly listening = computed(() => this.voiceStatus() === 'listening');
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

  /** Coloca o cursor no fim do campo (ex.: depois de ditar a pergunta). */
  focus(): void {
    const el = this.textInput().nativeElement;
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(el.value.length, el.value.length);
    });
  }

  protected submit(): void {
    if (this.canSend()) this.send.emit();
  }

  protected openFilePicker(): void {
    this.fileInput().nativeElement.click();
  }

  protected onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) this.fileSelected.emit(file);
  }
}
