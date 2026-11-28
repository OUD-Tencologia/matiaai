import { Component, EventEmitter, OnInit, Output, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { SkeletonModule } from 'primeng/skeleton';
import { AuthService } from '@core/auth/auth.service';
import { ConversationService } from '@core/conversations/conversation.service';

@Component({
  selector: 'app-sidebar',
  imports: [RouterModule, FormsModule, InputTextModule, SkeletonModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar implements OnInit {
  @Output() close = new EventEmitter<void>();

  private authService = inject(AuthService)

  private readonly router = inject(Router);
  private readonly conversationService = inject(ConversationService);

  /** Atalhos reais do histórico (o chat atualiza depois de cada pergunta, favorito ou exclusão). */
  readonly recentes = this.conversationService.recentes;
  readonly favoritos = this.conversationService.favoritas;
  busca = '';

  ngOnInit(): void {
    this.conversationService.atualizarMenu();
  }

  /** Abre o histórico do chat já filtrado pelo texto digitado. */
  buscarConsultas(): void {
    this.router.navigate(['/matia/chat'], { queryParams: { historico: this.busca.trim() } });
    this.busca = '';
    this.close.emit();
  }

  /** "há 5 min", "há 2 h", "ontem", "12 de nov." */
  tempoRelativo(data: string | null): string {
    if (!data) return '';
    const minutos = Math.floor((Date.now() - new Date(data).getTime()) / 60000);
    if (minutos < 1) return 'agora';
    if (minutos < 60) return `há ${minutos} min`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `há ${horas} h`;
    if (horas < 48) return 'ontem';
    return new Date(data).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
  }

  onNavigate() {
  this.close.emit();
}

isAdmin(): boolean {
  return this.authService.currentUser()?.role === 'SUPER-ADMIN';
}

hasAdminAccess(): boolean {
  const role = this.authService.currentUser()?.role;
  return role === 'SUPER-ADMIN' || role === 'ADMIN';
}

  logout() {
    this.authService.logout();
  }
}
