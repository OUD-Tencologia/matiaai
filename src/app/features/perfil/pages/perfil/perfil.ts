import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { FormsModule, FormBuilder, FormGroup, Validators, 
  AbstractControl, ValidationErrors } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { NotificationService } from '@core/notification/notification.service';


//Imports de pipes
import { BrDatePipe } from '@shared/pipes/br-date-pipe';
import { BrlCurrencyPipe } from '@shared/pipes/brl-currency-pipe';

// Imports dos seus Services e Models
import { AuthService } from '@core/auth/auth.service';
import { CompanyLookupService as CompanyService } from '../../data/company-lookup.service';
import { UserService } from '../../data/user.service';
import { UserProfile, UserProfileUpdate, ActivityHistory, UserPayload} from '../../data/user.models';
import { Setup2FAResponse } from '@core/auth/auth.models';

// Imports do PrimeNG
import { SelectModule } from 'primeng/select';
import { InputOtpModule } from 'primeng/inputotp';
import { InputTextModule } from 'primeng/inputtext';
import { Button } from '@shared/ui/button/button';
import { Modal } from '@shared/ui/modal/modal';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge } from '@shared/ui/badge/badge';
import { Avatar } from '@shared/ui/avatar/avatar';
import { FormField } from '@shared/ui/form-field/form-field';
import { Spinner } from '@shared/ui/spinner/spinner';
interface Permissao {
  label: string;
  ativo: boolean;
}

interface AreaJuridica {
  nome: string;
  cor: string;
  ativo: boolean;
  permissoes: Permissao[];
}

interface Atividade {
  id: number;
  tipo: string;
  icone: string;
  titulo: string;
  detalhe: string;
  tempo: string;
}

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [
    Button,
    PageHeader,
    Card,
    Badge,
    Avatar,
    FormField,
    Spinner,
    SelectModule,
    CommonModule,
    FormsModule,
    Modal,
    InputOtpModule,
    InputTextModule,
    BrDatePipe,
    BrlCurrencyPipe,
    ReactiveFormsModule,
  ],
  templateUrl: './perfil.html',
  styleUrl: './perfil.scss',
})
export class Perfil implements OnInit {

  // Injeções de dependência
  private authService = inject(AuthService);
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private _companyService = inject(CompanyService);
  private readonly notify = inject(NotificationService);
  private sanitizer = inject(DomSanitizer);

  // Variáveis de UI: Senha
  showAtual = false;
  showNova = false;
  showConfirm = false;
  readonly areasJuridicas = ['Todas as áreas', 'Tributário', 'Trabalhista', 'Civil', 'Administrativo', 'Penal'];

  forca = 0;
  forcaLabel = '—';
  forcaClasse = '';
  forcaCor = '';

  // Variáveis do formulário e carregamento
  passwordForm!: FormGroup;
  isChangingPassword = false;

  // Variáveis de Estado do 2FA (Ativação)
  is2FAEnabled: boolean = false;
  displayModal2FA: boolean = false;
  qrCodeImage: SafeUrl | string | null = null; 
  setupOtpValue: string = '';

  // Variáveis adicionais para o Modal de Desativação
  displayModalDisable2FA: boolean = false;
  disableOtpValue: string = '';

  // Dados do Usuário
  userProfile: UserProfile | null = null;

  // Signal do dados das empresas
  empresasList = signal<any[]>([]);

  // Arrays
  areas: AreaJuridica[] = [];
  atividades: ActivityHistory[] = [];

  ngOnInit(): void {
    // 1. Pegamos IMEDIATAMENTE os dados básicos que o Login salvou no Signal
    const usuarioLogado = this.authService.currentUser();
    if (usuarioLogado) {
      // Preenchemos a tela com o que já temos (Nome, Email, Role)
      this.userProfile = {
        ...this.userProfile,
        nome: usuarioLogado.nome,
        email: usuarioLogado.email,
        role: usuarioLogado.role,
        empresa_id: usuarioLogado.empresa_id
      } as UserProfile;
    }
    this.initPasswordForm();
    this.carregarDadosDoUsuario();
    this.carregarEmpresas();
  }

  carregarDadosDoUsuario() {
  this.userService.getProfile().subscribe({
    next: (user: UserProfile) => {
      if (user.data_nascimento) {
        user.data_nascimento = new Date(user.data_nascimento).toISOString().split('T')[0];
      }
      this.userProfile = {
        ...user,
        empresa_id: user.empresa_id || this.userProfile?.empresa_id || null,
      };
      this.is2FAEnabled = user.two_factor_enabled;
    },
    error: (err) => {
      console.error('Erro 400 detalhado:', err);
      this.notify.httpError(err, 'Não foi possível carregar os dados.', 'Erro');
    }
  });
}

  // Função para carregar as empresas
  carregarEmpresas() {
    this._companyService.getCompanies().subscribe({
      next: (res: any) => {
        const dados = Array.isArray(res) ? res : (res.data || []);
        this.empresasList.set(dados);
      }
    });
  }

  // Função para retornar o nome da empresa baseado no ID que vem no userProfile
  getNomeEmpresa(id: string | null | undefined): string {
    if (!id) return 'Não informada';
    const empresa = this.empresasList().find(e => e.id === id);
    return empresa ? empresa.name : 'Carregando...';
  }

  private initPasswordForm(): void {
    this.passwordForm = this.fb.group({
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  // Validador que garante que a nova senha e a confirmação são iguais
  // O erro `mismatch` fica no campo de confirmação, onde o app-form-field o exibe.
  private passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
    const password = group.get('newPassword')?.value;
    const confirm = group.get('confirmPassword');
    if (!confirm) return null;
    const { mismatch, ...others } = confirm.errors ?? {};
    if (confirm.value && password !== confirm.value) {
      confirm.setErrors({ ...others, mismatch: true });
      return { passwordMismatch: true };
    }
    if (mismatch) confirm.setErrors(Object.keys(others).length ? others : null);
    return null;
  }

  // Método que envia os dados para a API
  onSubmitPassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.isChangingPassword = true;
    
    // Pega os valores desestruturados do formulário
    const { currentPassword, newPassword } = this.passwordForm.value;

    this.authService.changePassword({ currentPassword, newPassword }).subscribe({
      next: (response) => {
        this.isChangingPassword = false;
        this.passwordForm.reset(); // Limpa os campos após o sucesso
        
        // Garante que os olhinhos voltem a ficar fechados
        this.showAtual = false; this.showNova = false; this.showConfirm = false;

        this.notify.success(response.message || 'Senha alterada com sucesso!', 'Sucesso');
      },
      error: (err) => {
        this.isChangingPassword = false;
        this.notify.httpError(err, err.error?.message || 'Senha atual incorreta ou erro ao alterar.', 'Erro');
      }
    }); 
}

  // ==========================================
  // FLUXO 2FA - ATIVAÇÃO
  // ==========================================

  abrirSetup2FA() {
  this.displayModal2FA = true;
  this.setupOtpValue = '';
  this.qrCodeImage = null;

  // Garanta que o AuthService.get2FASetup() também retorne Observable<Setup2FAResponse>
  this.authService.get2FASetup().subscribe({
    next: (res: Setup2FAResponse) => {
     
      
      // Se o backend enviar 'qrCodeDataUrl', mas sua interface diz 'qrcode',
      // você pode fazer essa pequena validação:
      const rawData = res.qrcode || (res as any).qrCodeDataUrl;

      if (rawData) {
        this.qrCodeImage = this.sanitizer.bypassSecurityTrustUrl(rawData);
      }
    },
    error: (err) => {
      this.displayModal2FA = false;
      this.notify.httpError(err, 'Erro ao gerar QR Code.', 'Falha');
    }
  });
}
  carregarHistorico() {
    this.userService.getActivityHistory().subscribe({
      next: (data) => {
        this.atividades = data;
      },
      error: (err: unknown) => {
        this.notify.httpError(err, 'Não foi possível carregar o histórico.', 'Erro');
      }
    });
  }

  // Mantenha apenas para o feedback visual por enquanto
  salvarSenha() {
    this.mostrarToast('info', 'Aviso', 'A alteração de senha estará disponível em breve.');
  }

  confirmarAtivacao() {
    if (this.setupOtpValue.length < 6) return;

    this.authService.enable2FA(this.setupOtpValue).subscribe({
      next: (res) => {
        this.is2FAEnabled = true;
        this.displayModal2FA = false;
        this.mostrarToast('success', 'Segurança', 'Autenticação 2FA ativada com sucesso!');
      },
      error: (err) => {
        this.setupOtpValue = '';
        const msg = err.error?.message || 'Código inválido ou expirado.';
        this.notify.httpError(err, msg, 'Código Inválido');
      }
    });
  }

  // ==========================================
  // FLUXO 2FA - DESATIVAÇÃO
  // ==========================================

  abrirDesativar2FA() {
    this.displayModalDisable2FA = true;
    this.disableOtpValue = '';
  }

  confirmarDesativacao() {
    if (this.disableOtpValue.length < 6) return;

    this.authService.disable2FA(this.disableOtpValue).subscribe({
      next: (res) => {
        this.is2FAEnabled = false;
        this.displayModalDisable2FA = false;
        this.mostrarToast('info', 'Aviso', 'Autenticação 2FA foi desativada com segurança.');
      },
      error: (err) => {
        this.disableOtpValue = ''; // Limpa o campo para o usuário tentar de novo
        const msg = err.error?.message || 'Código inválido ou expirado.';
        this.notify.httpError(err, msg, 'Erro');
      }
    });
  }

  // ==========================================
  // UTILITÁRIOS DA TELA
  // ==========================================

  checarForca(event: Event) {
    const val = (event.target as HTMLInputElement).value;
    if (!val) { this.forca = 0; this.forcaLabel = '—'; this.forcaCor = ''; return; }

    const forte = val.length >= 8 && /[A-Z]/.test(val) && /[0-9]/.test(val) && /[^A-Za-z0-9]/.test(val);
    const medio = val.length >= 6 && (/[A-Z]/.test(val) || /[0-9]/.test(val));

    if (forte) {
      this.forca = 3; this.forcaLabel = 'Forte';
      this.forcaClasse = 'strong'; this.forcaCor = 'var(--p-matia-color-feedback-success)';
    } else if (medio) {
      this.forca = 2; this.forcaLabel = 'Médio';
      this.forcaClasse = 'medium'; this.forcaCor = 'var(--p-matia-color-feedback-warn)';
    } else {
      this.forca = 1; this.forcaLabel = 'Fraco';
      this.forcaClasse = 'weak'; this.forcaCor = 'var(--p-matia-color-feedback-danger)';
    }
  }

  // Função para salvar os Dados Pessoais
  salvarDadosPessoais() {
    if (!this.userProfile) return;

    const dadosParaAtualizar: UserProfileUpdate = {
      nome: this.userProfile.nome,
      email: this.userProfile.email,
      telefone: this.userProfile.telefone,
      area_juridica: this.userProfile.area_juridica || undefined
    };

    this.userService.updateProfile(dadosParaAtualizar).subscribe({
      next: (res) => {
        this.mostrarToast('success', 'Sucesso', 'Dados atualizados com sucesso!');

        const usuarioAtualizado = (res.data || {
          ...this.authService.currentUser(),
          ...dadosParaAtualizar
        }) as UserPayload;

        this.authService.updateCurrentUser(usuarioAtualizado);

        // Recarregar os dados do perfil para garantir sincronia com campos do banco (ex: data_nascimento formatada)
        this.carregarDadosDoUsuario();
      },
      error: (err) => {
        const msg = err.error?.message || 'Erro ao atualizar dados.';
        this.notify.httpError(err, msg, 'Erro');
      }
    });
  }

  // Calcula a quantidade de dias desde a criação do perfil
  get diasAtivo(): number {
    // Se o perfil ainda não carregou a data de criação, retorna 0
    if (!this.userProfile?.creation_time) return 0;
    
    const dataCriacao = new Date(this.userProfile.creation_time);
    const dataAtual = new Date();
    
    // Calcula a diferença de tempo em milissegundos
    const diferencaMilissegundos = dataAtual.getTime() - dataCriacao.getTime();
    
    // Converte os milissegundos para dias inteiros
    const dias = Math.floor(diferencaMilissegundos / (1000 * 60 * 60 * 24));
    
    // Retorna os dias (garantindo que nunca seja negativo)
    return dias >= 0 ? dias : 0;
  }
  private mostrarToast(severity: 'success' | 'info' | 'warn' | 'error', summary: string, detail: string) {
    this.notify[severity](detail, summary);
  }
}