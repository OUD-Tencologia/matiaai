import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { AdminData, CompanyData, RegisterCompanyRequest } from '../../data/company.models';
import { CompanyService } from '../../data/company.service';
import { PLANO_OPTIONS } from '../../data/company-options';

/** "02/02/2005" → "2005-02-02". */
function dataBrParaIso(valor: string): string {
  if (!valor || !valor.includes('/')) return valor;
  const [dia, mes, ano] = valor.split('/');
  return `${ano}-${mes}-${dia}`;
}

/**
 * Modal de cadastro/edição de empresa. Sem `company` cria (empresa + administrador base);
 * com `company` edita. Faz a chamada à API e emite `saved` em caso de sucesso.
 */
@Component({
  selector: 'app-company-form-modal',
  imports: [FormsModule, InputMaskModule, InputTextModule, SelectModule, ToggleSwitchModule, Button, FormField, Modal],
  templateUrl: './company-form-modal.html',
  styleUrl: './company-form-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyFormModal {
  private readonly companyService = inject(CompanyService);
  private readonly notify = inject(NotificationService);

  /** Aberto/fechado (two-way: `[(visible)]`). */
  readonly visible = model(false);
  /** Empresa em edição; `null` = nova empresa. */
  readonly company = input<CompanyData | null>(null);
  readonly saved = output<void>();

  protected readonly editing = computed(() => !!this.company());
  protected readonly planoOptions = PLANO_OPTIONS;
  protected readonly saving = signal(false);

  protected empresa: Partial<CompanyData> = {};
  protected admin: Partial<AdminData> = {};
  private snapshot = '';

  constructor() {
    // Cada abertura recomeça do zero (ou da empresa em edição).
    effect(() => {
      if (!this.visible()) return;
      const c = this.company();
      this.empresa = c ? { ...c } : { active: true, plano: 'trial' };
      this.admin = {};
      this.snapshot = this.serializar();
    });
  }

  private serializar(): string {
    return JSON.stringify([this.empresa, this.admin]);
  }

  /** Protege contra descarte acidental (o app-modal pede confirmação). */
  protected dirty(): boolean {
    return this.visible() && this.serializar() !== this.snapshot;
  }

  protected submit(): void {
    if (this.editing()) this.atualizar();
    else this.cadastrar();
  }

  private atualizar(): void {
    this.saving.set(true);
    this.companyService.updateCompany(this.empresa.id!, this.empresa).subscribe({
      next: () => this.concluir('Empresa atualizada com sucesso!'),
      error: (err: unknown) => {
        this.saving.set(false);
        this.notify.httpError(err, 'Não foi possível atualizar a empresa.', 'Erro');
      },
    });
  }

  private cadastrar(): void {
    const e = this.empresa;
    const a = this.admin;
    if (!e.name || !e.cnpj || !e.email || !e.phone || !e.plano) {
      this.notify.warn('Preencha todos os campos obrigatórios da empresa (*).', 'Atenção');
      return;
    }
    if (e.cnpj.replace(/\D/g, '').length < 14) {
      this.notify.warn('O CNPJ digitado não possui os 14 números.', 'CNPJ incompleto');
      return;
    }
    if (!a.nome || !a.cpf || !a.email || !a.telefone || !a.profile_password) {
      this.notify.warn('Preencha todos os campos obrigatórios do administrador (*).', 'Atenção');
      return;
    }

    const payload: RegisterCompanyRequest = {
      company: { ...(e as CompanyData) },
      admin: { ...(a as AdminData), data_nascimento: dataBrParaIso(a.data_nascimento || '') },
    };

    this.saving.set(true);
    this.companyService.registerCompany(payload).subscribe({
      next: () => this.concluir('Empresa cadastrada com sucesso!'),
      error: (err: any) => {
        this.saving.set(false);
        this.notify.httpError(err, err.error?.message || 'Verifique os dados e tente novamente.', 'Falha no cadastro');
      },
    });
  }

  private concluir(mensagem: string): void {
    this.saving.set(false);
    this.notify.success(mensagem, 'Sucesso');
    this.visible.set(false);
    this.saved.emit();
  }
}
