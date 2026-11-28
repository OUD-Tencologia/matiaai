import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notification/notification.service';
import { BrDatePipe } from '@shared/pipes/br-date-pipe';
import { BrlCurrencyPipe } from '@shared/pipes/brl-currency-pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge } from '@shared/ui/badge/badge';
import { Avatar } from '@shared/ui/avatar/avatar';
import { CompanyLookupService } from '../../data/company-lookup.service';
import { UserService } from '../../data/user.service';
import { UserPayload, UserProfile, UserProfileUpdate } from '../../data/user.models';
import { ProfileInfoForm } from '../../components/profile-info-form/profile-info-form';
import { PasswordChangeForm } from '../../components/password-change-form/password-change-form';
import { TwoFactorCard } from '../../components/two-factor-card/two-factor-card';

const DIA_MS = 1000 * 60 * 60 * 24;

/**
 * Meu perfil — orquestrador (spec 002, T076): carrega o perfil, mostra o resumo e salva os dados
 * pessoais. Senha e 2FA são autossuficientes em perfil/components.
 */
@Component({
  selector: 'app-perfil',
  imports: [
    DatePipe,
    DecimalPipe,
    BrDatePipe,
    BrlCurrencyPipe,
    PageHeader,
    Card,
    Badge,
    Avatar,
    ProfileInfoForm,
    PasswordChangeForm,
    TwoFactorCard,
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly companyService = inject(CompanyLookupService);
  private readonly notify = inject(NotificationService);

  readonly userProfile = signal<UserProfile | null>(null);
  readonly is2FAEnabled = signal(false);
  readonly salvandoPerfil = signal(false);
  private readonly empresas = signal<{ id: string; name: string }[]>([]);

  readonly nomeEmpresa = computed(() => {
    const id = this.userProfile()?.empresa_id;
    if (!id) return 'Não informada';
    return this.empresas().find((e) => e.id === id)?.name ?? 'Carregando...';
  });

  /** Dias desde a criação da conta (nunca negativo). */
  readonly diasAtivo = computed(() => {
    const criacao = this.userProfile()?.creation_time;
    if (!criacao) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(criacao).getTime()) / DIA_MS));
  });

  ngOnInit(): void {
    // Mostra já o que o login guardou; o restante chega em carregarDadosDoUsuario().
    const logado = this.authService.currentUser();
    if (logado) {
      this.userProfile.set({
        nome: logado.nome,
        email: logado.email,
        role: logado.role,
        empresa_id: logado.empresa_id,
      } as UserProfile);
    }
    this.carregarDadosDoUsuario();
    this.carregarEmpresas();
  }

  carregarDadosDoUsuario(): void {
    this.userService.getProfile().subscribe({
      next: (user: UserProfile) => {
        if (user.data_nascimento) {
          user.data_nascimento = new Date(user.data_nascimento).toISOString().split('T')[0];
        }
        this.userProfile.update((atual) => ({ ...user, empresa_id: user.empresa_id || atual?.empresa_id || null }));
        this.is2FAEnabled.set(user.two_factor_enabled);
      },
      error: (err: unknown) => this.notify.httpError(err, 'Não foi possível carregar os dados.', 'Erro'),
    });
  }

  private carregarEmpresas(): void {
    this.companyService.getCompanies().subscribe({
      next: (res: any) => this.empresas.set(Array.isArray(res) ? res : res.data || []),
    });
  }

  salvarDadosPessoais(dados: UserProfileUpdate): void {
    this.salvandoPerfil.set(true);
    this.userService.updateProfile(dados).subscribe({
      next: (res) => {
        this.salvandoPerfil.set(false);
        this.notify.success('Dados atualizados com sucesso!', 'Sucesso');
        const atualizado = (res.data || { ...this.authService.currentUser(), ...dados }) as UserPayload;
        this.authService.updateCurrentUser(atualizado);
        // Recarrega para sincronizar com o banco (ex.: data de nascimento formatada).
        this.carregarDadosDoUsuario();
      },
      error: (err) => {
        this.salvandoPerfil.set(false);
        this.notify.httpError(err, err.error?.message || 'Erro ao atualizar dados.', 'Erro');
      },
    });
  }
}
