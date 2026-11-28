import { ChangeDetectionStrategy, Component, computed, effect, input, linkedSignal, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SliderModule } from 'primeng/slider';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { LlmConfigModel } from '../../data/llm-config.models';
import { LlmConfigUpdate, tempLabel } from '../../data/llm-options';

export type ConnectionStatus = 'idle' | 'testing' | 'ok' | 'error';

const STATUS_ICONS: Record<ConnectionStatus, string> = {
  idle: 'pi pi-circle',
  testing: 'pi pi-spin pi-spinner',
  ok: 'pi pi-check-circle',
  error: 'pi pi-times-circle',
};

/** Painel de configuração do modelo selecionado. Edita uma cópia e emite só os campos aceitos pela API. */
@Component({
  selector: 'app-llm-config-panel',
  imports: [
    FormsModule,
    InputNumberModule,
    InputTextModule,
    SliderModule,
    ToggleSwitchModule,
    Button,
    Card,
    EmptyState,
    FormField,
  ],
  templateUrl: './llm-config-panel.html',
  styleUrl: './llm-config-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LlmConfigPanel {
  readonly model = input<LlmConfigModel | null>(null);
  readonly saving = input(false);
  readonly status = input<ConnectionStatus>('idle');
  readonly statusMessage = input('Conexão não testada');

  readonly save = output<LlmConfigUpdate>();
  readonly test = output<LlmConfigUpdate>();

  protected readonly tempLabel = tempLabel;
  protected readonly showApiKey = signal(false);
  protected readonly statusIcon = computed(() => STATUS_ICONS[this.status()]);

  /** Cópia editável; reinicia quando outro modelo é selecionado. */
  protected readonly form = linkedSignal(() => {
    const m = this.model();
    return m ? { ...m } : null;
  });

  constructor() {
    // Ao trocar de modelo, limpa a chave digitada e volta a ocultá-la.
    effect(() => {
      this.model();
      untracked(() => {
        this.novaChave = '';
        this.showApiKey.set(false);
      });
    });
  }

  /** A API nunca devolve a chave: o campo fica vazio e só é enviado quando preenchido. */
  protected novaChave = '';

  protected payload(): LlmConfigUpdate {
    const m = this.form()!;
    const dados: LlmConfigUpdate = {
      nome: m.nome,
      ia_model: m.ia_model,
      ativo: m.ativo,
      padrao: m.padrao,
      max_tokens: m.max_tokens,
      temperatura: m.temperatura,
      limite_custo: m.limite_custo,
    };
    if (this.novaChave.trim()) dados.api_key = this.novaChave.trim();
    return dados;
  }
}
