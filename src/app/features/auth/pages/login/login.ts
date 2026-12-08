import { Component, OnInit, inject, signal } from '@angular/core';
import { serverMessage } from '@core/http/server-message';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { PasswordModule } from 'primeng/password';
import { InputTextModule } from 'primeng/inputtext';
import { NotificationService } from '@core/notification/notification.service';

import { AuthService } from '@core/auth/auth.service';
import { LoginRequest, AuthResponse } from '@core/auth/auth.models';
import { Button } from '@shared/ui/button/button';
import { FormField } from '@shared/ui/form-field/form-field';
import { AuthShell } from '../../components/auth-shell/auth-shell';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    AuthShell,
    Button,
    FormField,
    RouterModule,
    InputTextModule,
    ReactiveFormsModule,
    PasswordModule,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  showPassword = false;
  isLoading = signal<boolean>(false);
  errorMessage = signal<string | null>(null);

  loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    profile_password: ['', [Validators.required, Validators.minLength(6)]]
  });

  ngOnInit(): void {
    // Motivo do logout (definido pelo AuthService antes do reload)
    const motivo = this.route.snapshot.queryParamMap.get('motivo');
    if (motivo === 'expired') {
      this.notify.sessionExpired();
    } else if (motivo === 'user') {
      this.notify.info('Você saiu com segurança.', 'Sessão encerrada');
    }
    if (motivo) {
      this.router.navigate([], { queryParams: {}, replaceUrl: true });
    }
  }

  onSubmit(): void {
    // Envio único: só pelo (ngSubmit) do formulário; ignora reenvio durante a requisição.
    if (this.loginForm.invalid || this.isLoading()) return;

    this.isLoading.set(true);
    this.errorMessage.set(null);

    const credentials = this.loginForm.value as LoginRequest;

    this.authService.login(credentials).subscribe({
      next: (response: AuthResponse) => {
        this.isLoading.set(false);

        // Cenário 1: O usuário TEM 2FA ativado
        if ('requires_2fa' in response) {
          this.notify.info('Por favor, insira o código do seu autenticador.', '2FA Necessário');

          // Usando UrlTree para navegação programática
          const tree = this.router.createUrlTree(['/login-two-factor']);
          this.router.navigateByUrl(tree);
        }

        // Cenário 2: O usuário NÃO TEM 2FA ativado (Entrada Direta)
        else if ('token' in response) {
          this.notify.success('Login realizado com sucesso.', 'Bem-vindo!');

          // Criamos a árvore e navegamos substituindo a URL atual no histórico
          const tree = this.router.createUrlTree(['/matia/chat']);
          this.router.navigateByUrl(tree, { replaceUrl: true });
        }
      },
      error: (error) => {
        this.isLoading.set(false);
        this.errorMessage.set(
          serverMessage(error) ?? 'Erro ao tentar fazer login. Verifique suas credenciais.'
        );
      }
    });
  }
}