import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { GENERATED_DOCUMENT_TITLE_MAX, GeneratedDocument } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { DocumentsLibraryService, libraryErrorMessage } from '../../data/documents-library.service';

/** Renomear documento: o novo título também vira o nome do arquivo nos próximos downloads. */
@Component({
  selector: 'app-rename-document-modal',
  imports: [FormsModule, InputTextModule, Button, FormField, Modal],
  template: `
    <app-modal [(visible)]="visible" title="Renomear documento" size="sm" [dirty]="sujo()" [loading]="salvando()">
      <form (ngSubmit)="salvar()" novalidate>
        <app-form-field label="Título" required inputId="doc-titulo"
          [hint]="titulo().length + '/' + max + ' caracteres. O nome do arquivo acompanha o título.'">
          <input pInputText id="doc-titulo" name="titulo" type="text" [maxlength]="max" [ngModel]="titulo()" (ngModelChange)="titulo.set($event)" />
        </app-form-field>
      </form>
      <div modal-footer>
        <app-button variant="secondary" (clicked)="visible.set(false)">Cancelar</app-button>
        <app-button icon="pi pi-check" [disabled]="!valido()" [loading]="salvando()" (clicked)="salvar()">Salvar</app-button>
      </div>
    </app-modal>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RenameDocumentModal {
  private readonly service = inject(DocumentsLibraryService);
  private readonly notify = inject(NotificationService);

  readonly visible = model(false);
  readonly doc = input<Pick<GeneratedDocument, 'id' | 'title'> | null>(null);
  readonly renamed = output<GeneratedDocument>();

  protected readonly max = GENERATED_DOCUMENT_TITLE_MAX;
  readonly titulo = signal('');
  readonly salvando = signal(false);
  protected readonly valido = computed(() => this.titulo().trim().length > 0 && this.titulo().trim() !== this.doc()?.title);
  protected readonly sujo = computed(() => this.titulo() !== (this.doc()?.title ?? ''));

  constructor() {
    effect(() => {
      const d = this.doc();
      if (this.visible()) untracked(() => this.titulo.set(d?.title ?? ''));
    });
  }

  salvar(): void {
    const d = this.doc();
    if (!d || !this.valido() || this.salvando()) return;
    this.salvando.set(true);
    this.service.rename(d.id, this.titulo().trim()).subscribe({
      next: (doc) => {
        this.salvando.set(false);
        this.notify.success(`Agora o documento se chama "${doc.title}".`, 'Documento renomeado');
        this.renamed.emit(doc);
        this.visible.set(false);
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        this.notify.httpError(err, libraryErrorMessage(err, 'Não foi possível renomear o documento.'), 'Renomear documento');
      },
    });
  }
}
