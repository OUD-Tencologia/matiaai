import { ChangeDetectionStrategy, Component, effect, inject, input, model, signal, untracked } from '@angular/core';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { DocxViewer } from '@shared/ui/docx-viewer/docx-viewer';
import { Modal } from '@shared/ui/modal/modal';
import { DocumentTemplate } from '../../data/document-template.models';
import { DocumentTemplateService } from '../../data/document-template.service';

/** Mostra o .docx real do template (o mesmo arquivo usado na geração). */
@Component({
  selector: 'app-template-preview-modal',
  imports: [Button, DocxViewer, Modal],
  template: `
    <app-modal [(visible)]="visible" [title]="template()?.name ?? 'Template'" size="lg">
      <app-docx-viewer [file]="arquivo()" [scale]="0.8" />
      <div modal-footer>
        <app-button variant="secondary" (clicked)="visible.set(false)">Fechar</app-button>
      </div>
    </app-modal>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplatePreviewModal {
  private readonly service = inject(DocumentTemplateService);
  private readonly notify = inject(NotificationService);

  readonly visible = model(false);
  readonly template = input<DocumentTemplate | null>(null);
  protected readonly arquivo = signal<Blob | null>(null);

  constructor() {
    effect(() => {
      const t = this.template();
      const aberto = this.visible();
      untracked(() => {
        this.arquivo.set(null);
        if (!t || !aberto) return;
        this.service.fetchFile(t.id).subscribe({
          next: (blob) => this.arquivo.set(blob),
          error: (err: unknown) => this.notify.httpError(err, 'Não foi possível carregar o arquivo do template.'),
        });
      });
    });
  }
}
