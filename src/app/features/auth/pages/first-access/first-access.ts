import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PasswordModule } from 'primeng/password';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { AuthShell } from '../../components/auth-shell/auth-shell';
import { FormField } from '@shared/ui/form-field/form-field';

@Component({
  selector: 'app-first-access',
  standalone: true,
  imports: [
    AuthShell,
    Button,
    FormField,
    CommonModule,
    FormsModule,
    PasswordModule,
  ],
  templateUrl: './first-access.html',
  styleUrls: ['./first-access.scss']
})
export class FirstAccess {
  senhaAtual: string = '';
  novaSenha: string = '';
  confirmarSenha: string = '';

  isLoading: boolean = false;

  // 🌟 Injetando os serviços
  private authService = inject(AuthService);
  private router = inject(Router);
  private readonly notify = inject(NotificationService);

  onSubmit() {
    // 1. Validações do Front-end
    if (!this.senhaAtual || !this.novaSenha || !this.confirmarSenha) {
      this.notify.warn('Preencha todos os campos.', 'Atenção');
      return;
    }

    if (this.novaSenha !== this.confirmarSenha) {
      this.notify.error('A nova senha e a confirmação não coincidem.', 'Erro');
      return;
    }

    if (this.novaSenha.length < 6) {
      this.notify.warn('A senha deve ter no mínimo 6 caracteres.', 'Atenção');
      return;
    }

    // Passou pelas validações, liga o loading do botão
    this.isLoading = true;

    // 2. Chama a API
    this.authService.changeFirstAccessPassword({
      currentPassword: this.senhaAtual,
      newPassword: this.novaSenha
    }).subscribe({
      next: (response) => {
        this.isLoading = false;

        // Mostra o aviso de sucesso (usando a mensagem que veio do Fastify)
        this.notify.success(response.message, 'Sucesso!');

        // 3. 🌟 O PULO DO GATO: Atualizar o estado do Front-end
        // Atualizamos o Signal para que o Guard libere o acesso ao resto do sistema
        const currentUser = this.authService.getUser();
        if (currentUser) {
          this.authService.updateCurrentUser({ ...currentUser, primeiro_acesso: false });
        }

        // 4. Redireciona o usuário para o sistema
        this.router.navigate(['/matia/chat']);
      },
      error: (err) => {
        this.isLoading = false;
        
        // Pega a mensagem de erro formatada que mandamos do backend
        const errorMessage = err.error?.message || 'Ocorreu um erro ao tentar alterar a senha.';
        this.notify.httpError(err, errorMessage, 'Erro');
      }
    });
  }
}
