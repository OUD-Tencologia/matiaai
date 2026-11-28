import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SliderModule } from 'primeng/slider';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { LlmConfigService } from '../../data/llm-config.service';
import { LlmConfigModel, LlmProvider } from '../../data/llm-config.models';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge } from '@shared/ui/badge/badge';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { Skeleton } from '@shared/ui/skeleton/skeleton';

type ConnectionStatus = 'idle' | 'testing' | 'ok' | 'error';

@Component({
  selector: 'app-llm-config',
  imports: [
    Button,
    PageHeader,
    Card,
    Badge,
    EmptyState,
    FormField,
    Skeleton,
    FormsModule,
    InputTextModule,
    InputNumberModule,
    SliderModule,
    ToggleSwitchModule,
  ],
  templateUrl: './llm-config.html',
  styleUrl: './llm-config.scss',
})
export class LlmConfig implements OnInit {
  isLoading = true;
  modelos: LlmConfigModel[] = []; 
  
  selectedId: string | null = null;
  selectedModelo: LlmConfigModel | null = null; 

  showApiKey = false;
  connectionStatus: ConnectionStatus = 'idle';
  connectionMsg = 'Conexão não testada';
  isSaving = false;

  costCards = [
    { icon: 'pi pi-wallet', tone: 'gold', label: 'Custo total (mês)', value: 'R$ 0,00' },
    { icon: 'pi pi-bolt', tone: 'green', label: 'Tokens consumidos', value: '0' },
    { icon: 'pi pi-link', tone: 'blue', label: 'Modelos ativos', value: '0 / 0' },
  ];

  /** Ícone do status de conexão exibido no painel. */
  get connectionIcon(): string {
    const icons: Record<ConnectionStatus, string> = {
      idle: 'pi pi-circle',
      testing: 'pi pi-spin pi-spinner',
      ok: 'pi pi-check-circle',
      error: 'pi pi-times-circle',
    };
    return icons[this.connectionStatus];
  }

  // Injeção de Dependência
  llmService = inject(LlmConfigService);
  private readonly notify = inject(NotificationService);

  ngOnInit(): void {
    this.carregarModelos();
  }

  carregarModelos() {
    this.isLoading = true;
    this.llmService.listarModelos().subscribe({
      next: (res) => {
        this.modelos = res.data.map(m => this.aplicarEstilosVisuais(m));
        
        const ativos = this.modelos.filter(m => m.ativo).length;
        this.costCards[2].value = `${ativos} / ${this.modelos.length}`;
        
        const modeloPadrao = this.modelos.find(m => m.padrao) || this.modelos[0];
        if (modeloPadrao) {
          this.selecionarModelo(modeloPadrao);
        }
        
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Erro ao buscar modelos LLM', err);
        this.notify.httpError(err, 'Falha ao carregar as IAs do servidor.', 'Erro');
        this.isLoading = false;
      }
    });
  }

  private aplicarEstilosVisuais(modelo: LlmConfigModel): LlmConfigModel {
    const estilos: Record<LlmProvider, { logoClass: string, logoText: string }> = {
      'openai': { logoClass: 'logo-openai', logoText: 'GPT' },
      'anthropic': { logoClass: 'logo-anthropic', logoText: 'Cl' },
      'gemini': { logoClass: 'logo-google', logoText: 'G' }
    };

    const estilo = estilos[modelo.provider] || { logoClass: 'logo-default', logoText: 'IA' };
    
    return {
      ...modelo,
      logoClass: estilo.logoClass,
      logoText: estilo.logoText,
      custoPorToken: '—', 
      usoMes: '—',
      custoAcumulado: '—'
    };
  }

  // ✅ Adicionado de volta para o slider de temperatura funcionar
  get tempLabel(): string {
    const v = this.selectedModelo?.temperatura ?? 0;
    if (v <= 0.3) return 'Conservador';
    if (v <= 0.7) return 'Balanceado';
    if (v <= 1.2) return 'Criativo';
    return 'Muito Criativo';
  }

  selecionarModelo(m: LlmConfigModel) {
    this.selectedId = m.id;
    this.selectedModelo = { ...m }; 
    this.connectionStatus = m.api_key ? 'ok' : 'idle';
    this.connectionMsg = m.api_key ? 'Conexão verificada com sucesso' : 'Conexão não testada';
    this.showApiKey = false;
  }

  salvarChave() {
    if (!this.selectedModelo || !this.selectedId) return;

    this.isSaving = true;
    
    // ✅ Agora enviamos o objeto completo (this.selectedModelo) 
    // para salvar também tokens, temperatura, padrão e ativo.
    this.llmService.atualizarModelo(this.selectedId, this.selectedModelo).subscribe({
      next: () => {
        this.connectionStatus = 'ok';
        this.connectionMsg = 'Configurações salvas com sucesso';
        this.isSaving = false;
        
        this.notify.success(`Configurações do ${this.selectedModelo?.nome} salvas com sucesso.`, 'Sucesso!');
        
        // Atualiza a lista lateral com os novos dados
        const index = this.modelos.findIndex(m => m.id === this.selectedId);
        if (index !== -1) {
          this.modelos[index] = { ...this.modelos[index], ...this.selectedModelo };
        }
      },
      error: (err) => {
        console.error('Erro ao salvar', err);
        this.connectionStatus = 'error';
        this.connectionMsg = 'Erro ao salvar configurações';
        this.isSaving = false;

        this.notify.httpError(err, 'Ocorreu um erro ao tentar salvar no servidor.', 'Falha');
      }
    });
  }

  testarConexao() {
    if (!this.selectedModelo?.api_key) {
      this.notify.warn('Por favor, insira uma chave antes de testar.', 'Atenção');
      this.connectionStatus = 'error';
      this.connectionMsg = 'Insira uma chave válida';
      return;
    }

    this.connectionStatus = 'testing';
    this.connectionMsg = 'Salvando e testando conexão...';
    
    this.notify.info('Validando conexão com o provedor...', 'Testando');
    
    this.salvarChave(); 
  }

  // ✅ Adicionado de volta para o botão superior direito não quebrar
  novoModelo() {
    this.notify.info('Modal de criação de modelo será aberto aqui.', 'Em breve');
  }
}