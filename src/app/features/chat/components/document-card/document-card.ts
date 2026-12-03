import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { GeneratedDocument, legalDocTypeLabel } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { GeneratedDocumentService } from '../../data/generated-document.service';

/** Card de um documento Word gerado: nome, tipo de peça e download (sempre com URL nova). */
@Component({
  selector: 'app-document-card',
  imports: [DatePipe, Badge, Button],
  templateUrl: './document-card.html',
  styleUrl: './document-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DocumentCard {
  private readonly service = inject(GeneratedDocumentService);
  private readonly notify = inject(NotificationService);

  readonly document = input.required<GeneratedDocument>();
  protected readonly baixando = signal(false);
  protected readonly tipo = computed(() => legalDocTypeLabel(this.document().legal_doc_type));

  download(): void {
    if (this.baixando()) return;
    this.baixando.set(true);
    this.service.downloadUrl(this.document().id).subscribe({
      next: ({ url }) => {
        this.baixando.set(false);
        this.service.saveFromUrl(url, this.document());
      },
      error: (err: unknown) => {
        this.baixando.set(false);
        this.notify.httpError(err, 'Não foi possível baixar o documento. Tente novamente.');
      },
    });
  }
}
