import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { CompanyLookupService } from '../../data/company-lookup.service';
import { ProfileService } from '../../data/profile.service';
import { ProfileData } from '../../data/profile.models';
import { Opcao, ROLE_OPTIONS } from '../../data/user-options';
import { UserList } from '../../components/user-list/user-list';
import { UserDetailPanel } from '../../components/user-detail-panel/user-detail-panel';
import { UserFormModal } from '../../components/user-form-modal/user-form-modal';

/**
 * Gestão de perfis — orquestrador (spec 002, T077): carrega usuários e empresas, aplica os
 * filtros e salva/exclui. Tabela, painel de edição e modal de cadastro ficam em usuarios/components.
 */
@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, InputTextModule, SelectModule, Button, PageHeader, UserList, UserDetailPanel, UserFormModal],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
})
export class Usuarios implements OnInit {
  private readonly profileService = inject(ProfileService);
  private readonly companyService = inject(CompanyLookupService);
  private readonly notify = inject(NotificationService);
  private readonly confirmService = inject(ConfirmService);

  readonly perfis = signal<ProfileData[]>([]);
  readonly loading = signal(false);
  readonly salvando = signal(false);
  readonly selectedUser = signal<ProfileData | null>(null);
  readonly modalAberto = signal(false);
  private readonly empresas = signal<{ id: string; name: string }[]>([]);

  readonly nomesEmpresas = computed(() =>
    Object.fromEntries(this.empresas().map((e) => [e.id, e.name])) as Record<string, string>,
  );

  // Filtros
  readonly searchTerm = signal('');
  readonly perfilFilter = signal('');
  readonly statusFilter = signal('');

  readonly filtroPerfilOptions: Opcao[] = [{ label: 'Todos os perfis', value: '' }, ...ROLE_OPTIONS];
  readonly filtroStatusOptions: Opcao[] = [
    { label: 'Todos os status', value: '' },
    { label: 'Ativo', value: 'ativo' },
    { label: 'Inativo', value: 'inativo' },
  ];

  readonly filteredUsers = computed(() => {
    const termo = this.searchTerm().toLowerCase();
    const perfil = this.perfilFilter();
    const status = this.statusFilter();
    return this.perfis().filter(
      (u) =>
        (!termo || u.nome.toLowerCase().includes(termo) || u.email.toLowerCase().includes(termo)) &&
        (!perfil || u.role === perfil) &&
        (!status || u.status === status),
    );
  });

  ngOnInit(): void {
    this.carregarPerfis();
    this.carregarEmpresas();
  }

  carregarPerfis(): void {
    this.loading.set(true);
    this.profileService.getProfiles().subscribe({
      next: (res: any) => {
        this.perfis.set(Array.isArray(res) ? res : res.data || res.profiles || []);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Falha ao buscar usuários do servidor.', 'Erro');
        this.loading.set(false);
      },
    });
  }

  private carregarEmpresas(): void {
    this.companyService.getCompanies().subscribe({
      next: (res: any) => this.empresas.set(Array.isArray(res) ? res : res.data || []),
    });
  }

  salvarEdicao(user: ProfileData): void {
    const payload = {
      nome: user.nome,
      email: user.email,
      cpf: user.cpf,
      telefone: user.telefone,
      data_nascimento: user.data_nascimento,
      role: user.role,
      area_juridica: user.area_juridica,
      status: user.status,
      avatar_url: user.avatar_url,
    };

    this.salvando.set(true);
    this.profileService.updateProfile(user.id, payload).subscribe({
      next: () => {
        this.salvando.set(false);
        this.notify.success('Dados do usuário salvos com sucesso!', 'Atualizado');
        this.perfis.update((lista) => lista.map((u) => (u.id === user.id ? { ...u, ...payload } : u)));
        this.selectedUser.set({ ...user });
      },
      error: (err: unknown) => {
        this.salvando.set(false);
        this.notify.httpError(err, 'Falha ao atualizar o usuário.', 'Erro');
      },
    });
  }

  async excluir(usuario: ProfileData): Promise<void> {
    const id = usuario?.id;
    if (!id) return;
    const ok = await this.confirmService.confirmDelete(usuario.nome ? `o usuário ${usuario.nome}` : 'este usuário');
    if (!ok) return;

    this.profileService.deleteProfile(id).subscribe({
      next: () => {
        this.notify.success('Usuário removido com sucesso.', 'Excluído');
        this.perfis.update((lista) => lista.filter((u) => u.id !== id));
        if (this.selectedUser()?.id === id) this.selectedUser.set(null);
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível remover o usuário.', 'Erro'),
    });
  }
}
