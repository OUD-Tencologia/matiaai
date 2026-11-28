import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationService } from '@core/notification/notification.service';

// PrimeNG Imports
import { InputTextModule } from 'primeng/inputtext';
import { InputMaskModule } from 'primeng/inputmask';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
// Services e Models
import { CompanyService } from '../../data/company.service';
import { CompanyData, RegisterCompanyRequest, AdminData } from '../../data/company.models';
import { Button } from '@shared/ui/button/button';
import { Modal } from '@shared/ui/modal/modal';
import { ConfirmService } from '@core/confirm/confirm.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge, BadgeSeverity } from '@shared/ui/badge/badge';
import { Avatar } from '@shared/ui/avatar/avatar';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { CellDirective } from '@shared/ui/data-table/cell.directive';

@Component({
  selector: 'app-empresas',
  standalone: true,
  imports: [
    Button,
    Modal,
    PageHeader,
    Card,
    Badge,
    Avatar,
    EmptyState,
    FormField,
    DataTable,
    CellDirective,
    CommonModule,
    FormsModule,
    InputTextModule,
    InputMaskModule,
    SelectModule,
    ToggleSwitchModule,
  ],
  // 🌟 Garante que os serviços de alerta e confirmação funcionem
  templateUrl: './empresas.html',
  styleUrl: './empresas.scss',
})
export class EmpresasComponent implements OnInit {
  private readonly notify = inject(NotificationService);
  private readonly confirmService = inject(ConfirmService);
  private _companyService = inject(CompanyService);
  
  empresas = signal<CompanyData[]>([]);
  filteredEmpresas = signal<CompanyData[]>([]);
  selectedEmpresa = signal<CompanyData | null>(null);
  
  searchTerm = signal('');
  statusFilter = signal<'todas' | 'ativas' | 'inativas'>('todas');
  loading = signal(true);
  modalAberto = signal(false);
  editando = signal(false);
  
  novaEmpresa: Partial<CompanyData> = {};
  novoAdmin: Partial<AdminData> = {};
  private snapshotForm = '';

  private serializarForm(): string {
    return JSON.stringify([this.novaEmpresa, this.novoAdmin]);
  }

  /** Formulário do modal alterado desde a abertura (protege contra descarte acidental). */
  formAlterado(): boolean {
    return this.modalAberto() && this.serializarForm() !== this.snapshotForm;
  }

  readonly colunas: DataTableColumn[] = [
    { field: 'name', header: 'Empresa' },
    { field: 'plano', header: 'Plano' },
    { field: 'active', header: 'Status' },
    { field: 'usuarios_count', header: 'Usuários', align: 'right' },
    { field: 'consulta_mes', header: 'Consultas/mês', align: 'right' },
    { field: 'acoes', header: 'Ações', align: 'right', width: '6rem' },
  ];

  readonly planoOptions = [
    { label: 'Trial (30 dias)', value: 'trial' },
    { label: 'Básico', value: 'basico' },
    { label: 'Profissional', value: 'profissional' },
    { label: 'Enterprise', value: 'enterprise' },
  ];

  /** Cartões de resumo no topo da tela. */
  readonly statCards = computed(() => {
    const s = this.stats();
    return [
      { label: 'Total de empresas', value: s.total, icon: 'pi pi-building', tone: 'primary' },
      { label: 'Ativas', value: s.ativas, icon: 'pi pi-check-circle', tone: 'success' },
      { label: 'Inativas', value: s.inativas, icon: 'pi pi-pause-circle', tone: 'neutral' },
      { label: 'Em trial', value: s.trial, icon: 'pi pi-clock', tone: 'warn' },
    ];
  });

  
  // 📊 Estatísticas para os cards do topo (Casando com seu HTML)
  stats = computed(() => {
    const lista = this.empresas();
    return {
      total: lista.length,
      ativas: lista.filter(e => e.active).length,
      inativas: lista.filter(e => !e.active).length,
      trial: lista.filter(e => e.plano === 'trial').length,
      // Se quiser usar o total de usuários em algum lugar:
      totalUsuarios: lista.reduce((acc, curr) => acc + (Number(curr.usuarios_count) || 0), 0)
    };
  });

  ngOnInit() {
    this.carregarEmpresas();
  }

  // --- MÉTODOS DE FORMATAÇÃO (BATENDO COM SEU HTML) ---

  formatarPlano(plano?: string): string {
    const nomes: Record<string, string> = {
      trial: 'Trial (30 dias)',
      basico: 'Básico',
      profissional: 'Profissional',
      enterprise: 'Enterprise'
    };
    return plano ? nomes[plano] || plano : 'Não definido';
  }

  planoSeverity(plano?: string): BadgeSeverity {
    const mapa: Record<string, BadgeSeverity> = { trial: 'warn', basico: 'neutral', profissional: 'info', enterprise: 'accent' };
    return (plano && mapa[plano]) || 'neutral';
  }

  // --- LÓGICA DE NEGÓCIO ---

  carregarEmpresas() {
    this.loading.set(true);
    this._companyService.getCompanies().subscribe({
      next: (res: any) => {
        const dados = Array.isArray(res) ? res : (res.data || []);
        this.empresas.set(dados);
        this.aplicarFiltros();
        // Mantém o painel de detalhes em sincronia com os dados recarregados
        const sel = this.selectedEmpresa();
        if (sel) this.selectedEmpresa.set(dados.find((e: CompanyData) => e.id === sel.id) ?? null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Falha ao carregar empresas', 'Erro');
        this.loading.set(false);
      }
    });
  }

  aplicarFiltros() {
    let lista = this.empresas();
    const termo = this.searchTerm().toLowerCase();
    
    if (termo) {
      lista = lista.filter(e => 
        e.name?.toLowerCase().includes(termo) || 
        e.code?.toLowerCase().includes(termo) || 
        e.cnpj?.includes(termo)
      );
    }
    
    if (this.statusFilter() === 'ativas') lista = lista.filter(e => e.active);
    if (this.statusFilter() === 'inativas') lista = lista.filter(e => !e.active);
    
    this.filteredEmpresas.set(lista);
  }

  selecionarEmpresa(empresa: CompanyData) {
    this.selectedEmpresa.set(empresa);
  }

  abrirModalNovo() {
    this.editando.set(false);
    this.novaEmpresa = { active: true, plano: 'trial' };
    this.novoAdmin = {};
    this.snapshotForm = this.serializarForm();
    this.modalAberto.set(true);
  }

  editarEmpresa(empresa: CompanyData, event: Event) {
    event.stopPropagation();
    this.editando.set(true);
    this.novaEmpresa = { ...empresa };
    this.snapshotForm = this.serializarForm();
    this.modalAberto.set(true);
  }

  fecharModal() {
    this.modalAberto.set(false);
  }

  toggleStatus(empresa: CompanyData, event?: Event) {
    event?.stopPropagation();
    const novoStatus = !empresa.active;
    this._companyService.updateCompany(empresa.id!, { active: novoStatus }).subscribe({
      next: () => {
        this.notify.success('Status atualizado com sucesso!', 'Sucesso');
        this.carregarEmpresas();
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Não foi possível alterar o status da empresa.', 'Erro');
        this.carregarEmpresas(); // desfaz o switch otimista
      },
    });
  }

  async excluir(empresa: CompanyData) {
    const id = empresa?.id;
    if (!id) return;
    const nome = empresa.name;
    const ok = await this.confirmService.confirmDelete(nome ? `a empresa ${nome} e todos os seus dados` : 'esta empresa');
    if (!ok) return;

    this._companyService.deleteCompany(id).subscribe({
      next: () => {
        this.notify.success('Empresa excluída com sucesso!', 'Sucesso!');
        if (this.selectedEmpresa()?.id === id) this.selectedEmpresa.set(null);
        this.carregarEmpresas();
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível excluir a empresa', 'Erro'),
    });
  }

  salvarCadastro() {
  if (this.editando()) {
    // Atualização
    this._companyService.updateCompany(this.novaEmpresa.id!, this.novaEmpresa).subscribe({
      next: () => { 
        this.notify.success('Empresa atualizada com sucesso!', 'Sucesso');
        this.fecharModal(); 
        this.carregarEmpresas(); 
      },
      // 💡 ADIÇÃO: Tratamento de erro na edição
      error: (err) => {
        console.error('Erro ao atualizar:', err);
        this.notify.httpError(err, 'Não foi possível atualizar a empresa.', 'Erro');
      }
    });
  } else {
    // ➕ Criação

    // =========================================================
    // PASSO 1: VALIDAÇÃO DE FRONT-END (GUARDA-COSTAS)
    // =========================================================

    // 1.1 Verifica se os campos obrigatórios da Empresa estão preenchidos
    if (!this.novaEmpresa.name || !this.novaEmpresa.cnpj || !this.novaEmpresa.email || !this.novaEmpresa.phone || !this.novaEmpresa.plano) {
      this.notify.warn('Preencha todos os campos obrigatórios da Empresa (*).', 'Atenção');
      return;
    }

    // 1.2 Verifica se o CNPJ tem 14 dígitos (removendo pontos e barras da máscara)
    const cnpjLimpo = this.novaEmpresa.cnpj.replace(/\D/g, ''); 
    if (cnpjLimpo.length < 14) {
      this.notify.warn('O CNPJ digitado não possui os 14 números.', 'CNPJ Incompleto');
      return; 
    }

    // 1.3 Verifica se os campos obrigatórios do Admin estão preenchidos
    if (!this.novoAdmin.nome || !this.novoAdmin.cpf || !this.novoAdmin.email || !this.novoAdmin.telefone || !this.novoAdmin.profile_password) {
      this.notify.warn('Preencha todos os campos obrigatórios do Administrador (*).', 'Atenção');
      return; 
    }

    // =========================================================
    // PASSO 2: MONTAGEM E ENVIO (Se passou pelas validações)
    // =========================================================

    const payload: RegisterCompanyRequest = {
      company: { ...this.novaEmpresa as CompanyData },
      admin: { 
        ...this.novoAdmin as AdminData, 
        data_nascimento: this.formatarDataParaBanco(this.novoAdmin.data_nascimento || '')
      }
    };

    this._companyService.registerCompany(payload).subscribe({
      next: () => { 
        this.notify.success('Empresa cadastrada com sucesso!', 'Sucesso');
        this.fecharModal(); 
        this.carregarEmpresas(); 
      },
      // 💡 ADIÇÃO: Captura de erros vindos do Fastify (ex: CNPJ já cadastrado)
      error: (err) => {
        console.error('Erro retornado pelo backend:', err);
        // Tenta pegar a mensagem de erro específica do backend, se não, usa uma genérica
        const mensagemErro = err.error?.message || 'Verifique os dados e tente novamente.';
        this.notify.httpError(err, mensagemErro, 'Falha no Cadastro');
      }
    });
  }
}

  // Helper opcional se o seu input de data mudar para texto
  private formatarDataParaBanco(dataBr: string): string {
    if (!dataBr || !dataBr.includes('/')) return dataBr;
    const [dia, mes, ano] = dataBr.split('/');
    return `${ano}-${mes}-${dia}`;
  }
}