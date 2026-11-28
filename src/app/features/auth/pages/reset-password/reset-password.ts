import { Component, OnInit, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { NotificationService } from '@core/notification/notification.service';

// Importações do PrimeNG
import { PasswordModule } from 'primeng/password';
import { AuthService } from '@core/auth/auth.service';
import { Button } from '@shared/ui/button/button';
import { AuthShell } from '../../components/auth-shell/auth-shell';
import { FormField } from '@shared/ui/form-field/form-field';

@Component({
  selector: 'app-reset-password',
  imports: [
    AuthShell,
    Button,
    FormField,
    RouterModule,
    PasswordModule,
    ReactiveFormsModule,
  ],
  templateUrl: './reset-password.html',
  styleUrls: ['./reset-password.scss'],

})
export class ResetPassword implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private authService = inject(AuthService);
  private readonly notify = inject(NotificationService);

  resetForm!: FormGroup;
  token: string | null = null;
  isLoading = false;

  ngOnInit(): void {
    // 1. Captura o token da URL (ex: localhost:4200/reset-password?token=abc123)
    this.token = this.route.snapshot.queryParamMap.get('token');
/*
    // Se o usuário acessar a rota sem token, joga de volta pro login
    if (!this.token) {
      this.notify.error('Link inválido ou ausente. Solicite uma nova recuperação.', 'Erro');
      this.router.navigate(['/login']);
      return;
    }
*/
    // 2. Inicializa o formulário
    this.initForm();
    
  }

  private initForm(): void {
    this.resetForm = this.fb.group({
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  // 3. Validador customizado: garante que as duas senhas são idênticas.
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

  // 4. Envia para o Backend
  onSubmit(): void {
    if (this.resetForm.invalid || !this.token) {
      // Força a exibição dos erros (mensagens em vermelho) na tela
      this.resetForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const newPassword = this.resetForm.get('newPassword')?.value;

    this.authService.resetPassword({ token: this.token, newPassword }).subscribe({
      next: (response) => {
        this.notify.success(response.message || 'Senha alterada com sucesso. Você já pode fazer login.', 'Sucesso!');
        
        // Joga o usuário para o login após sucesso
        this.router.navigate(['/login']);
      },
      error: (err) => {
        this.isLoading = false;
        this.notify.httpError(err, err.error?.message || 'O link pode ter expirado. Tente novamente.', 'Falha na recuperação');
      }
    });
  }
}