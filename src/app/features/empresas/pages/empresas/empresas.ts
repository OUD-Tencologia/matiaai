import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { CompanyService } from '../../data/company.service';
import { CompanyData } from '../../data/company.models';
import { CompanyList } from '../../components/company-list/company-list';
import { CompanyDetailPanel } from '../../components/company-detail-panel/company-detail-panel';
import { CompanyFormModal } from '../../components/company-form-modal/company-form-modal';

type FiltroStatus = 'todas' | 'ativas' | 'inativas';

/**
 * Gestão de empresas — orquestrador (spec 002, T078): resumo, filtros, carregamento, ativar/desativar
 * e exclusão. Tabela, painel e modal de cadastro/edição ficam em empresas/components.
 */
@Component({
  selector: 'app-empresas',
  imports: [FormsModule, InputTextModule, Button, Card, PageHeader, CompanyList, CompanyDetailPanel, CompanyFormModal],
  templateUrl: './empresas.html',
  styleUrl: './empresas.scss',
})
export class EmpresasComponent implements OnInit {
  private readonly notify = inject(NotificationService);
  private readonly confirmService = inject(ConfirmService);
  private readonly companyService = inject(CompanyService);

  readonly empresas = signal<CompanyData[]>([]);
  readonly selectedEmpresa = signal<CompanyData | null>(null);
  readonly searchTerm = signal('');
  readonly statusFilter = signal<FiltroStatus>('todas');
  readonly loading = signal(true);
  readonly modalAberto = signal(false);
  readonly empresaEmEdicao = signal<CompanyData | null>(null);

  readonly filteredEmpresas = computed(() => {
    const termo = this.searchTerm().toLowerCase();
    const status = this.statusFilter();
    return this.empresas().filter(
      (e) =>
        (!termo ||
          e.name?.toLowerCase().includes(termo) ||
          e.code?.toLowerCase().includes(termo) ||
          e.cnpj?.includes(termo)) &&
        (status === 'todas' || (status === 'ativas' ? e.active : !e.active)),
    );
  });

  /** Cartões de resumo no topo da tela. */
  readonly statCards = computed(() => {
    const lista = this.empresas();
    const ativas = lista.filter((e) => e.active).length;
    return [
      { label: 'Total de empresas', value: lista.length, icon: 'pi pi-building', tone: 'primary' },
      { label: 'Ativas', value: ativas, icon: 'pi pi-check-circle', tone: 'success' },
      { label: 'Inativas', value: lista.length - ativas, icon: 'pi pi-pause-circle', tone: 'neutral' },
      { label: 'Em trial', value: lista.filter((e) => e.plano === 'trial').length, icon: 'pi pi-clock', tone: 'warn' },
    ];
  });

  ngOnInit(): void {
    this.carregarEmpresas();
  }

  carregarEmpresas(): void {
    this.loading.set(true);
    this.companyService.getCompanies().subscribe({
      next: (res: any) => {
        const dados: CompanyData[] = Array.isArray(res) ? res : res.data || [];
        this.empresas.set(dados);
        // Mantém o painel de detalhes em sincronia com os dados recarregados
        const sel = this.selectedEmpresa();
        if (sel) this.selectedEmpresa.set(dados.find((e) => e.id === sel.id) ?? null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Falha ao carregar empresas', 'Erro');
        this.loading.set(false);
      },
    });
  }

  /** `null` abre o cadastro; uma empresa abre a edição. */
  abrirModal(empresa: CompanyData | null): void {
    this.empresaEmEdicao.set(empresa);
    this.modalAberto.set(true);
  }

  toggleStatus(empresa: CompanyData): void {
    this.companyService.updateCompany(empresa.id!, { active: !empresa.active }).subscribe({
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

  async excluir(empresa: CompanyData): Promise<void> {
    const id = empresa?.id;
    if (!id) return;
    const ok = await this.confirmService.confirmDelete(
      empresa.name ? `a empresa ${empresa.name} e todos os seus dados` : 'esta empresa',
    );
    if (!ok) return;

    this.companyService.deleteCompany(id).subscribe({
      next: () => {
        this.notify.success('Empresa excluída com sucesso!', 'Sucesso');
        if (this.selectedEmpresa()?.id === id) this.selectedEmpresa.set(null);
        this.carregarEmpresas();
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível excluir a empresa', 'Erro'),
    });
  }
}
