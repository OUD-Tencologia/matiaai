import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { Spinner } from '@shared/ui/spinner/spinner';
import { DocumentAttachment } from '../../data/document.models';

/** Chip de um documento anexado ao chat (enviando, completo ou com erro). */
@Component({
  selector: 'app-attachment-chip',
  imports: [Button, Spinner],
  templateUrl: './attachment-chip.html',
  styleUrl: './attachment-chip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AttachmentChip {
  readonly doc = input.required<DocumentAttachment>();
  readonly remove = output<DocumentAttachment>();
  /** "Tentar novamente": reenvia o mesmo arquivo com a mesma chave (spec 003) */
  readonly retry = output<DocumentAttachment>();

  protected readonly icon = computed(() => {
    const status = this.doc().status;
    if (status === 'completo') return 'pi pi-check-circle';
    if (status === 'erro') return 'pi pi-exclamation-circle';
    return 'pi pi-upload';
  });
}
