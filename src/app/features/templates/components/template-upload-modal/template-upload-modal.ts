import { ChangeDetectionStrategy, Component, computed, effect, inject, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { DocumentTemplate, TEMPLATE_LIMITS } from '../../data/document-template.models';
import { DocumentTemplateService, templateErrorMessage } from '../../data/document-template.service';

/** "Enviar meu timbrado": escolhe o .docx, nome e padrão. Emite `created`. */
@Component({
  selector: 'app-template-upload-modal',
  imports: [FormsModule, CheckboxModule, InputTextModule, Button, FormField, Modal],
  templateUrl: './template-upload-modal.html',
  styleUrl: './template-upload-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplateUploadModal {
  private readonly service = inject(DocumentTemplateService);
  private readonly notify = inject(NotificationService);

  readonly visible = model(false);
  readonly created = output<DocumentTemplate>();

  protected readonly limits = TEMPLATE_LIMITS;
  protected readonly arquivo = signal<File | null>(null);
  protected readonly nome = signal('');
  protected readonly padrao = signal(false);
  protected readonly enviando = signal(false);
  protected readonly erroArquivo = signal<string | null>(null);
  protected readonly podeEnviar = computed(() => !!this.arquivo() && !this.erroArquivo() && !this.enviando());

  constructor() {
    effect(() => {
      if (this.visible()) return;
      this.arquivo.set(null);
      this.nome.set('');
      this.padrao.set(false);
      this.erroArquivo.set(null);
    });
  }

  protected escolher(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    input.value = '';
    this.arquivo.set(file);
    this.erroArquivo.set(null);
    if (!file) return;
    if (!/\.docx$/i.test(file.name)) this.erroArquivo.set('Escolha um arquivo Word (.docx).');
    else if (file.size > TEMPLATE_LIMITS.fileBytes) this.erroArquivo.set('O arquivo passa do limite de 10 MB.');
    else if (!this.nome().trim()) this.nome.set(file.name.replace(/\.docx$/i, '').replace(/_+/g, ' ').slice(0, TEMPLATE_LIMITS.name));
  }

  enviar(): void {
    const file = this.arquivo();
    if (!file || !this.podeEnviar()) return;
    this.enviando.set(true);
    this.service.upload(file, this.nome(), this.padrao()).subscribe({
      next: (t) => {
        this.enviando.set(false);
        this.visible.set(false);
        this.notify.success(`"${t.name}" foi cadastrado.`, 'Template enviado');
        this.created.emit(t);
      },
      error: (err: unknown) => {
        this.enviando.set(false);
        this.notify.httpError(err, templateErrorMessage(err, 'Não foi possível enviar o template.'), 'Template não enviado');
      },
    });
  }
}
