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
import { DocumentAttachment } from '../../data/document.models';
import { AttachmentChip } from '../attachment-chip/attachment-chip';

/** Área de digitação do chat: texto, gravação de áudio, anexo de documento e chips dos anexos. */
@Component({
  selector: 'app-chat-composer',
  imports: [FormsModule, InputTextModule, Button, AttachmentChip],
  templateUrl: './chat-composer.html',
  styleUrl: './chat-composer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChatComposer {
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  /** Texto da pergunta (two-way: `[(text)]`). */
  readonly text = model('');
  readonly attachments = input<DocumentAttachment[]>([]);
  /** Aguardando a resposta da IA. */
  readonly sending = input(false);
  readonly uploading = input(false);
  readonly recording = input(false);
  readonly dragActive = input(false);

  readonly send = output<void>();
  readonly toggleRecording = output<void>();
  readonly fileSelected = output<File>();
  readonly removeAttachment = output<DocumentAttachment>();

  protected readonly hasDocuments = computed(() =>
    this.attachments().some((d) => d.status === 'completo'),
  );
  protected readonly blocked = computed(() => this.sending() || this.uploading());
  protected readonly canSend = computed(() => !!this.text().trim() && !this.blocked());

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
