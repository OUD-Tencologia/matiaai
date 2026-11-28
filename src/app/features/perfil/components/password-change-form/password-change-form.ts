import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { FormField } from '@shared/ui/form-field/form-field';

/** O erro `mismatch` fica no campo de confirmação, onde o app-form-field o exibe. */
function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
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

/** Cartão "Alterar senha" do perfil (formulário + chamada à API). */
@Component({
  selector: 'app-password-change-form',
  imports: [ReactiveFormsModule, InputTextModule, Button, Card, FormField],
  templateUrl: './password-change-form.html',
  styleUrl: './password-change-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordChangeForm {
  private readonly authService = inject(AuthService);
  private readonly notify = inject(NotificationService);

  readonly passwordForm = inject(FormBuilder).nonNullable.group(
    {
      currentPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordMatchValidator },
  );

  protected readonly saving = signal(false);
  protected readonly showAtual = signal(false);
  protected readonly showNova = signal(false);
  protected readonly showConfirm = signal(false);

  onSubmitPassword(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    const { currentPassword, newPassword } = this.passwordForm.getRawValue();

    this.authService.changePassword({ currentPassword, newPassword }).subscribe({
      next: (response) => {
        this.saving.set(false);
        this.passwordForm.reset();
        this.showAtual.set(false);
        this.showNova.set(false);
        this.showConfirm.set(false);
        this.notify.success(response.message || 'Senha alterada com sucesso!', 'Sucesso');
      },
      error: (err) => {
        this.saving.set(false);
        this.notify.httpError(err, err.error?.message || 'Senha atual incorreta ou erro ao alterar.', 'Erro');
      },
    });
  }
}
