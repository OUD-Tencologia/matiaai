import { ChangeDetectionStrategy, Component, effect, inject, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputMaskModule } from 'primeng/inputmask';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { Modal } from '@shared/ui/modal/modal';
import { CreateProfilePayload } from '../../data/profile.models';
import { ProfileService } from '../../data/profile.service';
import { ROLE_OPTIONS, dataBrParaIso } from '../../data/user-options';

function perfilVazio(): CreateProfilePayload {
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
    avatar_url: '',
  };
}

/** Modal "Novo usuário": formulário + criação na API. Emite `created` em caso de sucesso. */
@Component({
  selector: 'app-user-form-modal',
  imports: [FormsModule, InputMaskModule, InputTextModule, SelectModule, Button, FormField, Modal],
  templateUrl: './user-form-modal.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UserFormModal {
  private readonly profileService = inject(ProfileService);
  private readonly notify = inject(NotificationService);

  /** Aberto/fechado (two-way: `[(visible)]`). */
  readonly visible = model(false);
  readonly created = output<void>();

  protected readonly roleOptions = ROLE_OPTIONS;
  protected readonly saving = signal(false);
  protected form: CreateProfilePayload = perfilVazio();
  private snapshot = JSON.stringify(this.form);

  /** Protege contra descarte acidental (o app-modal pede confirmação). */
  protected dirty(): boolean {
    return this.visible() && JSON.stringify(this.form) !== this.snapshot;
  }

  constructor() {
    // Cada abertura começa com o formulário limpo.
    effect(() => {
      if (this.visible()) {
        this.form = perfilVazio();
        this.snapshot = JSON.stringify(this.form);
      }
    });
  }

  protected submit(): void {
    const f = this.form;
    if (!f.nome || !f.email || !f.cpf || !f.data_nascimento || !f.profile_password) {
      this.notify.error('Preencha o Nome, E-mail, CPF, Data de Nascimento e Senha.', 'Campos obrigatórios');
      return;
    }

    const payload: Partial<CreateProfilePayload> = {
      nome: f.nome,
      email: f.email,
      cpf: f.cpf,
      telefone: f.telefone,
      data_nascimento: dataBrParaIso(f.data_nascimento),
      profile_password: f.profile_password,
      role: f.role || 'USER',
      status: f.status || 'ativo',
    };
    // Campos opcionais só vão preenchidos (string vazia gera 400 no backend).
    if (f.area_juridica?.trim()) payload.area_juridica = f.area_juridica;
    if (f.avatar_url?.trim()) payload.avatar_url = f.avatar_url;

    this.saving.set(true);
    this.profileService.createProfile(payload as CreateProfilePayload).subscribe({
      next: () => {
        this.saving.set(false);
        this.notify.success('Usuário criado com sucesso!', 'Sucesso');
        this.visible.set(false);
        this.created.emit();
      },
      error: (err: unknown) => {
        this.saving.set(false);
        this.notify.httpError(err, 'Verifique os dados ou se o e-mail/CPF já existe.', 'Erro no cadastro');
      },
    });
  }
}
