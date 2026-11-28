import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { LlmConfigService } from '../../data/llm-config.service';
import { LlmConfigModel } from '../../data/llm-config.models';
import { LlmConfigUpdate } from '../../data/llm-options';
import { LlmConfigList } from '../../components/llm-config-list/llm-config-list';
import { ConnectionStatus, LlmConfigPanel } from '../../components/llm-config-panel/llm-config-panel';
import { LlmConfigFormModal } from '../../components/llm-config-form-modal/llm-config-form-modal';

/**
 * Configuração de LLMs — orquestrador (spec 002, T079): carrega os modelos, salva a configuração
 * e mantém o status da conexão. Lista, painel e modal de cadastro ficam em llm-config/components.
 */
@Component({
  selector: 'app-llm-config',
  imports: [Button, Card, PageHeader, LlmConfigList, LlmConfigPanel, LlmConfigFormModal],
  templateUrl: './llm-config.html',
  styleUrl: './llm-config.scss',
})
export class LlmConfig implements OnInit {
  private readonly llmService = inject(LlmConfigService);
  private readonly notify = inject(NotificationService);

  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly modelos = signal<LlmConfigModel[]>([]);
  readonly selectedId = signal<string | null>(null);
  readonly selectedModelo = computed(() => this.modelos().find((m) => m.id === this.selectedId()) ?? null);
  readonly modalAberto = signal(false);

  readonly connectionStatus = signal<ConnectionStatus>('idle');
  readonly connectionMsg = signal('Conexão não testada');

  readonly costCards = computed(() => {
    const lista = this.modelos();
    return [
      // Custos e tokens ainda não vêm da API (placeholder até existir o endpoint de uso).
      { icon: 'pi pi-wallet', tone: 'gold', label: 'Custo total (mês)', value: 'R$ 0,00' },
      { icon: 'pi pi-bolt', tone: 'green', label: 'Tokens consumidos', value: '0' },
      { icon: 'pi pi-link', tone: 'blue', label: 'Modelos ativos', value: `${lista.filter((m) => m.ativo).length} / ${lista.length}` },
    ];
  });

  ngOnInit(): void {
    this.carregarModelos();
  }

  carregarModelos(selecionar?: string): void {
    this.loading.set(true);
    this.llmService.listarModelos().subscribe({
      next: (res) => {
        const lista = res.data ?? [];
        this.modelos.set(lista);
        const alvo = lista.find((m) => m.id === selecionar) ?? lista.find((m) => m.padrao) ?? lista[0];
        if (alvo) this.selecionarModelo(alvo);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Falha ao carregar as IAs do servidor.', 'Erro');
        this.loading.set(false);
      },
    });
  }

  selecionarModelo(m: LlmConfigModel): void {
    this.selectedId.set(m.id);
    this.connectionStatus.set('idle');
    this.connectionMsg.set('Conexão não testada');
  }

  salvar(dados: LlmConfigUpdate): void {
    const id = this.selectedId();
    if (!id) return;

    this.saving.set(true);
    this.llmService.atualizarModelo(id, dados).subscribe({
      next: () => {
        this.saving.set(false);
        this.connectionStatus.set('ok');
        this.connectionMsg.set('Configurações salvas com sucesso');
        this.notify.success(`Configurações do ${dados.nome} salvas com sucesso.`, 'Sucesso');
        // Marcar um modelo como padrão desmarca os outros no servidor: recarrega a lista.
        if (dados.padrao) this.carregarModelos(id);
        else this.modelos.update((lista) => lista.map((m) => (m.id === id ? { ...m, ...dados } : m)));
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.connectionStatus.set('error');
        this.connectionMsg.set('Erro ao salvar configurações');
        this.notify.httpError(err, 'Ocorreu um erro ao tentar salvar no servidor.', 'Falha');
      },
    });
  }

  /** Ainda não há endpoint de teste: salva a configuração (com a chave nova) e reflete o resultado. */
  testarConexao(dados: LlmConfigUpdate): void {
    if (!dados.api_key) {
      this.connectionStatus.set('error');
      this.connectionMsg.set('Insira a chave de API para testar');
      this.notify.warn('Por favor, insira uma chave antes de testar.', 'Atenção');
      return;
    }
    this.connectionStatus.set('testing');
    this.connectionMsg.set('Salvando e testando conexão...');
    this.salvar(dados);
  }
}
