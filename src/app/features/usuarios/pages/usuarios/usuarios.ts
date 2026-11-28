import { Component, OnInit, computed, signal, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { InputTextModule } from 'primeng/inputtext';
import { InputMaskModule } from 'primeng/inputmask';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { CompanyLookupService as CompanyService } from '../../data/company-lookup.service';
import { ProfileService } from '../../data/profile.service';
import { ProfileData, CreateProfilePayload } from '../../data/profile.models';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { Modal } from '@shared/ui/modal/modal';
import { ConfirmService } from '@core/confirm/confirm.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge } from '@shared/ui/badge/badge';
import { Avatar } from '@shared/ui/avatar/avatar';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { FormField } from '@shared/ui/form-field/form-field';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { CellDirective } from '@shared/ui/data-table/cell.directive';

interface Opcao { label: string; value: string }

@Component({
  selector: 'app-usuarios',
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
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios {
  //Injetamos as dependências do service e messageService
  private _profileService = inject(ProfileService);
  private _companyService = inject(CompanyService);
  private readonly notify = inject(NotificationService);
  private readonly confirmService = inject(ConfirmService);


  // Gerenciamento de Estado (Signals)
  perfis = signal<ProfileData[]>([]);
  empresasList = signal<any[]>([]);
  filteredUsers = signal<ProfileData[]>([]);
  selectedUser = signal<ProfileData | null>(null);
  modalAberto = signal(false);
  loading = signal(false);

  // Computed Properties
  selectedId = computed(() => this.selectedUser()?.id || null);

  readonly colunas: DataTableColumn[] = [
    { field: 'nome', header: 'Usuário' },
    { field: 'role', header: 'Perfil' },
    { field: 'empresa_id', header: 'Empresa' },
    { field: 'area_juridica', header: 'Área jurídica' },
    { field: 'status', header: 'Status' },
    { field: 'acoes', header: 'Ações', align: 'right', width: '6rem' },
  ];

  readonly roleOptions: Opcao[] = [
    { label: 'Administrador (ADMIN)', value: 'ADMIN' },
    { label: 'Usuário (USER)', value: 'USER' },
  ];
  /** Super-Admin só aparece (desabilitado) quando o usuário editado já é Super-Admin. */
  readonly roleOptionsSuperAdmin: Opcao[] = [
    { label: 'Super Administrador (SUPER-ADMIN)', value: 'SUPER-ADMIN' },
    ...this.roleOptions,
  ];
  readonly filtroPerfilOptions: Opcao[] = [{ label: 'Todos os perfis', value: '' }, ...this.roleOptions];
  readonly filtroStatusOptions: Opcao[] = [
    { label: 'Todos os status', value: '' },
    { label: 'Ativo', value: 'ativo' },
    { label: 'Inativo', value: 'inativo' },
  ];

  // Filtros de Tela
  searchTerm = '';
  perfilFilter = '';
  statusFilter = '';

  // Modelo de Criação
  novoProfile: CreateProfilePayload = this.gerarPerfilVazio();
  private snapshotForm = '';

  /** Formulário do modal alterado desde a abertura (protege contra descarte acidental). */
  formAlterado(): boolean {
    return this.modalAberto() && JSON.stringify(this.novoProfile) !== this.snapshotForm;
  }

  ngOnInit() {
    this.carregarPerfis();
    this.carregarEmpresas();
  }

  // ==========================================
  // CHAMADAS À API (CRUD)
  // ==========================================

  carregarPerfis() {
    this.loading.set(true);
    this._profileService.getProfiles().subscribe({
      next: (res: any) => {
        // Blindagem igual a que fizemos na empresa
        const dados = Array.isArray(res) ? res : (res.data || res.profiles || []);
        this.perfis.set(dados);
        this.aplicarFiltros();
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Falha ao buscar usuários do servidor.', 'Erro');
        this.loading.set(false);
      }
    });
  }

  carregarEmpresas() {
    this._companyService.getCompanies().subscribe({
      next: (res: any) => {
        const dados = Array.isArray(res) ? res : (res.data || []);
        this.empresasList.set(dados);
      }
    });
  }

  getNomeEmpresa(empresaId?: string): string {
    if (!empresaId) return 'Não informada';
    
    // Procura na lista a empresa que tem o mesmo ID
    const empresaEncontrada = this.empresasList().find(e => e.id === empresaId);
    
    // Retorna o nome se achar, se não achar retorna um aviso (ajuste .name ou .nome conforme seu model)
    return empresaEncontrada ? empresaEncontrada.name : 'Empresa não encontrada'; 
  }

  salvarCadastro() {
    // 1. Validação Básica
    if (!this.novoProfile.nome || !this.novoProfile.email || !this.novoProfile.cpf || !this.novoProfile.data_nascimento || !this.novoProfile.profile_password) {
      this.mostrarMensagem('error', 'Campos Obrigatórios', 'Preencha o Nome, E-mail, CPF, Data de Nascimento e Senha.');
      return;
    }

    // 2. Formatação da Data (De DD/MM/AAAA para YYYY-MM-DD)
    let dataFormatada = this.novoProfile.data_nascimento;
    if (dataFormatada && dataFormatada.includes('/')) {
      const partes = dataFormatada.split('/');
      // Garante que tem 3 partes (dia, mes, ano) antes de inverter
      if (partes.length === 3) {
        dataFormatada = `${partes[2]}-${partes[1]}-${partes[0]}`;
      }
    }

    //

    // 3. Montar o Payload Limpo apenas com os campos obrigatórios
    const payload: any = {
      nome: this.novoProfile.nome,
      email: this.novoProfile.email,
      cpf: this.novoProfile.cpf,
      telefone: this.novoProfile.telefone,
      data_nascimento: dataFormatada, // 👈 Enviando a data invertida pro banco!
      profile_password: this.novoProfile.profile_password,
      role: this.novoProfile.role || 'USER',
      status: this.novoProfile.status || 'ativo'
    };

    // 4. Só envia os campos opcionais se o usuário tiver digitado algo neles (Evita o Erro 400)
    if (this.novoProfile.area_juridica && this.novoProfile.area_juridica.trim() !== '') {
      payload.area_juridica = this.novoProfile.area_juridica;
    }
    if (this.novoProfile.avatar_url && this.novoProfile.avatar_url.trim() !== '') {
      payload.avatar_url = this.novoProfile.avatar_url;
    }

    // 5. Envia para o Backend
    this._profileService.createProfile(payload).subscribe({
      next: () => {
        this.mostrarMensagem('success', 'Sucesso', 'Usuário criado com sucesso!');
        this.fecharModal();
        this.carregarPerfis();
      },
      error: (err) => {
        console.error('Erro detalhado do Backend:', err);
        this.notify.httpError(err, 'Verifique os dados ou se o e-mail/CPF já existe.', 'Erro no Cadastro');
      }
    });
  }

  salvarEdicao() {
    const usuarioAtual = this.selectedUser();
    if (!usuarioAtual) return;

    // 🔄 TRADUÇÃO DA DATA PARA O BANCO (Português -> Inglês)
    let dataParaBanco = usuarioAtual.data_nascimento;
    if (dataParaBanco && dataParaBanco.includes('/')) {
      const [dia, mes, ano] = dataParaBanco.split('/');
      dataParaBanco = `${ano}-${mes}-${dia}`; // Volta para "2005-02-02"
    }

    // Monta o payload com a data convertida
    const payloadUpdate = {
      nome: usuarioAtual.nome,
      email: usuarioAtual.email,
      cpf: usuarioAtual.cpf,
      telefone: usuarioAtual.telefone,
      data_nascimento: dataParaBanco, // 👈 Aqui vai a data tratada
      role: usuarioAtual.role,
      area_juridica: usuarioAtual.area_juridica,
      status: usuarioAtual.status,
      avatar_url: usuarioAtual.avatar_url
    };

    this._profileService.updateProfile(usuarioAtual.id, payloadUpdate).subscribe({
      next: () => {
        this.mostrarMensagem('success', 'Atualizado', 'Dados do usuário salvos com sucesso!');
        this.carregarPerfis();
      },
      error: (err: unknown) => this.notify.httpError(err, 'Falha ao atualizar o usuário.', 'Erro')
    });
  }

  async excluir(usuario: ProfileData) {
    const id = usuario?.id;
    if (!id) return;
    const nome = usuario.nome;
    const ok = await this.confirmService.confirmDelete(nome ? `o usuário ${nome}` : 'este usuário');
    if (!ok) return;

    this._profileService.deleteProfile(id).subscribe({
      next: () => {
        this.mostrarMensagem('success', 'Excluído', 'Usuário removido com sucesso.');
        this.perfis.update(lista => lista.filter(u => u.id !== id));
        this.aplicarFiltros();
        if (this.selectedId() === id) this.selectedUser.set(null); // Limpa o painel lateral
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível remover o usuário.', 'Erro')
    });
  }

  // ==========================================
  // CONTROLE DE INTERFACE E UTILITÁRIOS
  // ==========================================

  aplicarFiltros() {
    let lista = this.perfis();
    if (!Array.isArray(lista)) return;

    if (this.searchTerm) {
      const termo = this.searchTerm.toLowerCase();
      lista = lista.filter(u =>
        u.nome.toLowerCase().includes(termo) ||
        u.email.toLowerCase().includes(termo)
      );
    }
    if (this.perfilFilter) {
      lista = lista.filter(u => u.role === this.perfilFilter);
    }
    if (this.statusFilter) {
      lista = lista.filter(u => u.status === this.statusFilter);
    }

    this.filteredUsers.set(lista);
  }

  selecionarUsuario(usuario: ProfileData) {
    // Clonamos o objeto para evitar que a edição "ao vivo" altere a lista 
    const usuarioParaEdicao = { ...usuario };

    // 🔄 TRADUÇÃO DA DATA PARA A TELA (Inglês -> Português)
    if (usuarioParaEdicao.data_nascimento) {
      // Pega só a parte YYYY-MM-DD caso venha com hora (T00:00:00.000Z)
      const dataString = String(usuarioParaEdicao.data_nascimento).split('T')[0]; 
      
      if (dataString.includes('-')) {
        const [ano, mes, dia] = dataString.split('-');
        usuarioParaEdicao.data_nascimento = `${dia}/${mes}/${ano}`; // Fica "02/02/2005"
      }
    }

    this.selectedUser.set(usuarioParaEdicao);
  }

  alternarStatus() {
    const user = this.selectedUser();
    if (user) {
      const novoStatus = user.status === 'ativo' ? 'inativo' : 'ativo';
      this.selectedUser.set({ ...user, status: novoStatus });
    }
  }

  abrirModal() {
    this.novoProfile = this.gerarPerfilVazio();
    this.snapshotForm = JSON.stringify(this.novoProfile);
    this.modalAberto.set(true);
  }

  fecharModal() {
    this.modalAberto.set(false);
  }


  private gerarPerfilVazio(): CreateProfilePayload {
    return {
      nome: '',
      email: '',
      cpf: '',
      telefone: '',
      data_nascimento: '',
      profile_password: '',
      role: 'USER',
      area_juridica: '',
      status: 'ativo',
      avatar_url: ''
    };
  }

  private mostrarMensagem(severidade: 'success' | 'info' | 'warn' | 'error', sumario: string, detalhe: string) {
    this.notify[severidade](detalhe, sumario);
  }
}