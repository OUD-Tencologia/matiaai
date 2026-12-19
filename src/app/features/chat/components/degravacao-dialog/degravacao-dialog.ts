import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AudioEvidenceApi, DegravacaoResult } from '@core/audio/audio-evidence-api.service';
import { serverMessage } from '@core/http/server-message';
import { GENERATED_DOCUMENT_TITLE_MAX } from '@core/models';
import { NotificationService } from '@core/notification/notification.service';
import { DocumentTemplateService } from '@features/templates/data/document-template.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { saveFromUrl } from '@shared/utils/save-from-url';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { firstValueFrom } from 'rxjs';

/** Valor do select para o Modelo MATIA (o backend recebe null). */
const MODELO_MATIA = '__matia__';

/** "Degravação - <nome sem extensão>" (o mesmo título padrão do backend). */
export function tituloDegravacao(nome: string): string {
  return `Degravação - ${nome.replace(/\.[^.]+$/, '')}`.slice(0, GENERATED_DOCUMENT_TITLE_MAX);
}

/** Modo simplificado do "Gerar Word" para a degravação (spec 007, T059): título, modelo e assinatura. */
@Component({
  selector: 'app-degravacao-dialog',
  imports: [FormsModule, CheckboxModule, InputTextModule, SelectModule, Button, FormField, Modal],
  templateUrl: './degravacao-dialog.html',
  styleUrl: './degravacao-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DegravacaoDialog {
  private readonly api = inject(AudioEvidenceApi);
  private readonly templatesApi = inject(DocumentTemplateService);
  private readonly notify = inject(NotificationService);
  private readonly document = inject(DOCUMENT);

  readonly visible = model(false);
  readonly audioId = input.required<string>();
  readonly audioName = input.required<string>();
  readonly exported = output<DegravacaoResult>();

  protected readonly tituloMax = GENERATED_DOCUMENT_TITLE_MAX;
  protected readonly titulo = signal('');
  protected readonly template = signal<string>(MODELO_MATIA);
  protected readonly assinatura = signal(false);
  protected readonly opcoes = signal<Array<{ label: string; value: string }>>([{ label: 'Modelo MATIA', value: MODELO_MATIA }]);
  protected readonly gerando = signal(false);
  protected readonly erro = signal<string | null>(null);
  protected readonly podeGerar = computed(() => !!this.titulo().trim() && !this.gerando());

  constructor() {
    effect(() => {
      if (!this.visible()) return;
      const nome = this.audioName();
      untracked(() => {
        this.titulo.set(tituloDegravacao(nome));
        this.erro.set(null);
        void this.carregarModelos();
      });
    });
  }

  private async carregarModelos(): Promise<void> {
    try {
      const lista = await firstValueFrom(this.templatesApi.list());
      this.opcoes.set([{ label: 'Modelo MATIA', value: MODELO_MATIA }, ...lista.map((t) => ({ label: t.name, value: t.id }))]);
      this.template.set(lista.find((t) => t.is_default)?.id ?? MODELO_MATIA);
    } catch {
      // Sem a lista, gera no Modelo MATIA
    }
  }

  async gerar(): Promise<void> {
    if (!this.podeGerar()) return;
    this.gerando.set(true);
    this.erro.set(null);
    try {
      const r = await firstValueFrom(
        this.api.degravacao(this.audioId(), {
          title: this.titulo().trim(),
          template_id: this.template() === MODELO_MATIA ? null : this.template(),
          include_signature: this.assinatura(),
        }),
      );
      saveFromUrl(this.document, r.download_url, r.document.filename);
      this.notify.success(`"${r.document.title}" foi gerada e está em Meus Documentos.`, 'Degravação');
      if (r.used_default_layout) this.notify.info('A degravação usou o layout padrão do MATIA.', 'Degravação');
      this.exported.emit(r);
      this.visible.set(false);
    } catch (err) {
      this.erro.set(serverMessage(err) ?? 'Não foi possível gerar a degravação. Tente de novo.');
    } finally {
      this.gerando.set(false);
    }
  }
}
