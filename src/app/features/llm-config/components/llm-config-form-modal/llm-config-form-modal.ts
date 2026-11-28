import { ChangeDetectionStrategy, Component, effect, inject, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { LlmConfigModel, LlmProvider } from '../../data/llm-config.models';
import { LlmConfigService } from '../../data/llm-config.service';
import { PROVIDER_OPTIONS } from '../../data/llm-options';

interface NovoModelo {
  nome: string;
  provider: LlmProvider;
  ia_model: string;
  api_key: string;
  padrao: boolean;
}

const vazio = (): NovoModelo => ({ nome: '', provider: 'anthropic', ia_model: '', api_key: '', padrao: false });

/** Modal "Adicionar modelo": cria uma configuração de LLM (POST /llm-config). */
@Component({
  selector: 'app-llm-config-form-modal',
  imports: [FormsModule, InputTextModule, SelectModule, ToggleSwitchModule, Button, FormField, Modal],
  templateUrl: './llm-config-form-modal.html',
  styleUrl: './llm-config-form-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LlmConfigFormModal {
  private readonly llmService = inject(LlmConfigService);
  private readonly notify = inject(NotificationService);

  readonly visible = model(false);
  readonly created = output<LlmConfigModel>();

  protected readonly providerOptions = PROVIDER_OPTIONS;
  protected readonly saving = signal(false);
  protected form: NovoModelo = vazio();

  constructor() {
    effect(() => {
      if (this.visible()) this.form = vazio();
    });
  }

  protected dirty(): boolean {
    return this.visible() && JSON.stringify(this.form) !== JSON.stringify(vazio());
  }

  protected submit(): void {
    const f = this.form;
    if (f.nome.trim().length < 2 || f.ia_model.trim().length < 3 || f.api_key.trim().length < 10) {
      this.notify.warn('Preencha o nome, o modelo (ex.: claude-sonnet-5-5) e uma chave de API válida.', 'Atenção');
      return;
    }
    const ia = PROVIDER_OPTIONS.find((p) => p.value === f.provider)!.ia;

    this.saving.set(true);
    this.llmService
      .criarModelo({ ...f, nome: f.nome.trim(), ia_model: f.ia_model.trim(), api_key: f.api_key.trim(), ia })
      .subscribe({
        next: (res: any) => {
          this.saving.set(false);
          this.notify.success(`Modelo "${f.nome}" adicionado.`, 'Sucesso');
          this.visible.set(false);
          this.created.emit(res?.data ?? res);
        },
        error: (err: unknown) => {
          this.saving.set(false);
          this.notify.httpError(err, 'Não foi possível adicionar o modelo.', 'Erro');
        },
      });
  }
}
