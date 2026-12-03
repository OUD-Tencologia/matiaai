import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { TemplateAction, TemplateCard } from '../../components/template-card/template-card';
import { TemplatePreviewModal } from '../../components/template-preview-modal/template-preview-modal';
import { TemplateUploadModal } from '../../components/template-upload-modal/template-upload-modal';
import { DocumentTemplate, TEMPLATE_LIMITS } from '../../data/document-template.models';
import { DocumentTemplateService, templateErrorMessage } from '../../data/document-template.service';

/** "Meus Templates": papéis timbrados do usuário (spec 001, US2). */
@Component({
  selector: 'app-templates-list',
  imports: [FormsModule, InputTextModule, Button, EmptyState, FormField, Modal, PageHeader, Skeleton, TemplateCard, TemplatePreviewModal, TemplateUploadModal],
  templateUrl: './templates-list.html',
  styleUrl: './templates-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TemplatesList implements OnInit {
  private readonly service = inject(DocumentTemplateService);
  private readonly notify = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly router = inject(Router);

  protected readonly limits = TEMPLATE_LIMITS;
  readonly templates = signal<DocumentTemplate[]>([]);
  readonly loading = signal(true);
  readonly ocupado = signal<string | null>(null);

  readonly uploadAberto = signal(false);
  readonly preview = signal<DocumentTemplate | null>(null);
  readonly previewAberto = signal(false);
  readonly renomeando = signal<DocumentTemplate | null>(null);
  readonly renomeAberto = signal(false);
  readonly novoNome = signal('');

  ngOnInit(): void {
    this.carregar();
  }

  carregar(): void {
    this.loading.set(true);
    this.service.list().subscribe({
      next: (lista) => {
        this.templates.set(lista);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.notify.httpError(err, 'Não foi possível carregar os templates.');
      },
    });
  }

  novoNoFormulario(): void {
    void this.router.navigate(['/matia/templates/novo']);
  }

  acao(t: DocumentTemplate, a: TemplateAction): void {
    switch (a) {
      case 'preview':
        this.preview.set(t);
        this.previewAberto.set(true);
        return;
      case 'edit':
        void this.router.navigate(['/matia/templates', t.id]);
        return;
      case 'rename':
        this.renomeando.set(t);
        this.novoNome.set(t.name);
        this.renomeAberto.set(true);
        return;
      case 'default':
        return this.executar(t, this.service.setDefault(t.id), `"${t.name}" agora é o padrão.`);
      case 'duplicate':
        return this.executar(t, this.service.duplicate(t.id), `Cópia de "${t.name}" criada.`);
      case 'delete':
        void this.excluir(t);
        return;
    }
  }

  private executar(t: DocumentTemplate, op: ReturnType<DocumentTemplateService['setDefault']>, ok: string): void {
    this.ocupado.set(t.id);
    op.subscribe({
      next: () => {
        this.ocupado.set(null);
        this.notify.success(ok);
        this.carregar();
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, templateErrorMessage(err, 'Não foi possível concluir a ação.'));
      },
    });
  }

  private async excluir(t: DocumentTemplate): Promise<void> {
    if (!(await this.confirm.confirmDelete(`o template "${t.name}"`))) return;
    this.ocupado.set(t.id);
    this.service.remove(t.id).subscribe({
      next: () => {
        this.ocupado.set(null);
        this.templates.update((l) => l.filter((x) => x.id !== t.id));
        this.notify.success(
          t.is_default ? 'Template excluído. Os próximos documentos usam o Modelo MATIA até você escolher outro padrão.' : 'Template excluído.',
        );
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, 'Não foi possível excluir o template.');
      },
    });
  }

  salvarNome(): void {
    const t = this.renomeando();
    const nome = this.novoNome().trim();
    if (!t || !nome) return;
    if (nome === t.name) {
      this.renomeAberto.set(false);
      return;
    }
    this.ocupado.set(t.id);
    this.service.update(t.id, { name: nome }).subscribe({
      next: (atual) => {
        this.ocupado.set(null);
        this.renomeAberto.set(false);
        this.templates.update((l) => l.map((x) => (x.id === atual.id ? atual : x)));
      },
      error: (err: unknown) => {
        this.ocupado.set(null);
        this.notify.httpError(err, templateErrorMessage(err, 'Não foi possível renomear.'));
      },
    });
  }
}
