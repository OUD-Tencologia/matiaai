import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '@env/environment';
import { 
  LoginRequest, 
  LoginResponse,
  ChangePasswordRequest, 
  AuthResponse, 
  Setup2FAResponse,
   ApiResponse,
   ResetPasswordRequest } from './auth.models';
import { UserPayload } from '@core/models/user-payload';
import { NotificationService } from '@core/notification/notification.service';

export type LogoutReason = 'user' | 'expired';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);
  private notify = inject(NotificationService);

  private readonly API_URL = `${environment.apiUrl}/api/auth`;

  // Signals de estado
  currentUser = signal<UserPayload | null>(null);
  isAuthenticated = signal<boolean>(false);

  // 🔥 Novo Signal para guardar o token temporário do 2FA
  // Não salvamos isso no LocalStorage por segurança!
  preAuthToken = signal<string | null>(null);

  constructor() {
    this.loadUserFromStorage();
  }

  private loadUserFromStorage() {
    const token = localStorage.getItem('matia_token');
    const userStr = localStorage.getItem('matia_user');

    if (token && userStr) {
      try {
        const user = JSON.parse(userStr) as UserPayload;
        this.currentUser.set(user);
        this.isAuthenticated.set(true);
      } catch (error) {
        this.logout();
      }
    }
  }

  // Rota que o Interceptor chama silenciosamente
  refreshToken(): Observable<LoginResponse> {
    // Passamos o objeto de opções com { withCredentials: true }
    // Isso avisa o navegador: "Pegue o cookie httpOnly de refresh e mande junto!"
    return this.http.post<LoginResponse>(
      `${this.API_URL}/refresh`, 
      {}, // Não mandamos nada no body, a mágica está no cookie
      { withCredentials: true } 
    ).pipe(
      tap((response) => {
        // Quando voltar com sucesso, atualizamos apenas o Access Token normal
        if (response.token) {
          localStorage.setItem('matia_token', response.token);
          // O backend já terá renovado o Cookie do Refresh Token automaticamente
        }
      })
    );
  }


  // 1. Mude o retorno para Observable<AuthResponse>
  login(credentials: LoginRequest): Observable<AuthResponse> {
  return this.http.post<AuthResponse>(`${this.API_URL}/login`, credentials).pipe(
    tap((response) => {
      // O Service agora APENAS gerencia o estado (Signals/Storage)
      if ('requires_2fa' in response) {
        // Guarda o token temporário para a próxima etapa
        this.preAuthToken.set(response.preAuthToken);
      } 
      else if ('token' in response) {
        // Grava token e user no LocalStorage via finalizeLogin
        this.finalizeLogin(response);
      }
    })
  );
}

  // Adicione este método no seu AuthService
  updateCurrentUser(user: UserPayload) {
    // 1. Atualiza o LocalStorage para que o F5 não perca a alteração
    localStorage.setItem('matia_user', JSON.stringify(user));

    // 2. Atualiza o Signal para que o Header mude NA HORA
    this.currentUser.set(user);
  }

  /**
   * FASE 2: Validação do código TOTP
   */
  login2FA(token2fa: string): Observable<LoginResponse> {
    const preToken = this.preAuthToken();

    return this.http.post<LoginResponse>(`${this.API_URL}/login-2fa`, {
      preAuthToken: preToken,
      token2fa: token2fa
    }).pipe(
      tap((response) => {
        if (response.token && response.user) {
          this.finalizeLogin(response);
          this.preAuthToken.set(null); // Limpa o token temporário
        }
      })
    );
  }

  /**
   * Centraliza a gravação dos dados após sucesso total
   */
  private finalizeLogin(response: LoginResponse) {
    localStorage.setItem('matia_token', response.token);
    localStorage.setItem('matia_user', JSON.stringify(response.user));

    this.currentUser.set(response.user);
    this.isAuthenticated.set(true);
    this.notify.resetSession();
  }

  // ==========================================
  // RECUPERAÇÃO E ALTERAÇÃO DE SENHA
  // ==========================================

   // 1. Esqueci minha senha (Público)
  
  forgotPassword(email: string): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.API_URL}/forgot-password`, { email });
  }

  /**
   * 2. Redefinir Senha (Público - via link do e-mail)
   * Recebe o token da URL e a nova senha definida pelo usuário.
   */
  resetPassword(data: ResetPasswordRequest): Observable<ApiResponse> {
    return this.http.post<ApiResponse>(`${this.API_URL}/reset-password`, data);
  }

  /**
   * 3. Alterar Senha (Privado - Usuário Logado)
   * Exige a senha atual para confirmar a troca pela nova.
   */
  changePassword(data: ChangePasswordRequest): Observable<ApiResponse & { token?: string }> {
    return this.http
      .post<ApiResponse & { token?: string }>(`${this.API_URL}/change-password`, data, { withCredentials: true })
      .pipe(tap((res) => this.guardarTokenDaTrocaDeSenha(res)));
  }

  // Adicione este método no seu AuthService
  changeFirstAccessPassword(data: ChangePasswordRequest): Observable<ApiResponse & { token?: string }> {
    return this.http
      .post<ApiResponse & { token?: string }>(`${this.API_URL}/first-access`, data, { withCredentials: true })
      .pipe(tap((res) => this.guardarTokenDaTrocaDeSenha(res)));
  }

  /**
   * Spec 005 (research R9): trocar a senha encerra as outras sessões. O backend devolve um token de acesso
   * novo (e grava o cookie da sessão nova); guardá-lo mantém este navegador conectado.
   */
  private guardarTokenDaTrocaDeSenha(res: { token?: string } | null | undefined): void {
    if (res?.token) localStorage.setItem('matia_token', res.token);
  }

  /**
   * Encerra a sessão. O motivo vai como query param para a tela de login exibir a notificação
   * depois do reload (o reload apagaria um toast mostrado aqui).
   */
  logout(reason: LogoutReason = 'user'): void {
    localStorage.clear();
    sessionStorage.clear();

    this.currentUser.set(null);
    this.isAuthenticated.set(false);
    this.preAuthToken.set(null);

    this.router.navigate(['/login'], { queryParams: { motivo: reason } }).then(() => {
      // Recarregar garante que todo estado em memória (services/componentes) seja descartado.
      window.location.reload();
    });
  }

  // 1. Pede o QR Code e garante que a resposta terá o formato Setup2FAResponse
  get2FASetup(): Observable<Setup2FAResponse> {
    // Passamos um objeto vazio porque o backend identifica o user pelo Bearer Token no Header
    return this.http.post<Setup2FAResponse>(`${this.API_URL}/setup-2fa`, {});
  }
  /**
   * 2. Ativa definitivamente o 2FA (Confirmação)
   * No Postman: POST http://localhost:3002/api/auth/confirm-2fa { "token": "062880" }
   */
  enable2FA(token: string): Observable<ApiResponse> {
    // Garante que o campo enviado se chama 'token' conforme seu teste no Postman
    return this.http.post<ApiResponse>(`${this.API_URL}/confirm-2fa`, { token });
  }

  /**
   * 3. Desativa a proteção 2FA
   * No Postman: POST http://localhost:3002/api/auth/disable-2fa { "token": "062880" }
   */
  disable2FA(token: string): Observable<ApiResponse> {
    // Seguindo a mesma lógica da ativação, enviamos o código para validar a remoção
    return this.http.post<ApiResponse>(`${this.API_URL}/disable-2fa`, { token });
  }

  // Retorna o objeto do usuário atual (ou null se não estiver logado)
  getUser(): UserPayload | null {
    return this.currentUser();
  }

  // Retorna se o usuário está logado
  isLoggedIn(): boolean {
    return this.isAuthenticated();
  }

  isTokenExpired(): boolean {
  const token = localStorage.getItem('matia_token');
  if (!token) return true;

  try {
    // Decodifica o payload do JWT (parte do meio, base64)
    const payload = JSON.parse(atob(token.split('.')[1]));
    const expirationTime = payload.exp * 1000; // exp vem em segundos, converte pra ms
    return Date.now() >= expirationTime;
  } catch {
    return true; // Se não conseguir decodificar, considera expirado
  }
}

  getToken(): string | null {
    return localStorage.getItem('matia_token');
  }
}