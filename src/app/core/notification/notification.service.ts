import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { MessageService, ToastMessageOptions } from 'primeng/api';

/** Tipos de notificação (data-model.md — Notification.type). */
export type NotificationType = 'success' | 'info' | 'warn' | 'error';

interface VisibleNotification {
  key: string;
  message: ToastMessageOptions;
  expiresAt: number;
}

const DEFAULT_SUMMARY: Record<NotificationType, string> = {
  success: 'Sucesso',
  info: 'Informação',
  warn: 'Atenção',
  error: 'Erro',
};

const DEFAULT_LIFE: Record<NotificationType, number> = {
  success: 3000,
  info: 3000,
  warn: 5000,
  error: 7000,
};

const MAX_VISIBLE = 4;
const SESSION_EXPIRED_TEXT = 'Sua sessão expirou. Entre novamente.';

/**
 * Ponto único para notificar o usuário (spec 002 — FR-002/FR-003).
 * Telas nunca usam o MessageService do PrimeNG diretamente.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly messages = inject(MessageService);
  private visible: VisibleNotification[] = [];
  private sessionExpiredShown = false;

  success(detail: string, summary?: string): void {
    this.show('success', detail, summary);
  }

  info(detail: string, summary?: string): void {
    this.show('info', detail, summary);
  }

  warn(detail: string, summary?: string): void {
    this.show('warn', detail, summary);
  }

  error(detail: string, summary?: string): void {
    this.show('error', detail, summary);
  }

  /**
   * Erro vindo de uma chamada HTTP: não notifica quando o errorInterceptor já exibiu a mensagem
   * genérica (sem conexão, 403, 429, 5xx), evitando duas notificações para o mesmo erro.
   */
  httpError(error: unknown, detail: string, summary?: string): void {
    if (isHandledGlobally(error)) return;
    this.error(detail, summary);
  }

  /** "Sessão expirada" — no máximo uma vez até o próximo login. */
  sessionExpired(): void {
    if (this.sessionExpiredShown) return;
    this.sessionExpiredShown = true;
    this.show('warn', SESSION_EXPIRED_TEXT, 'Sessão expirada');
  }

  /** Chamado após login bem-sucedido. */
  resetSession(): void {
    this.sessionExpiredShown = false;
  }

  clear(): void {
    this.visible = [];
    this.messages.clear();
  }

  /** Chamado pelo `<p-toast (onClose)>` quando o usuário fecha uma notificação. */
  onClosed(message: ToastMessageOptions): void {
    this.visible = this.visible.filter((v) => v.message !== message && v.key !== message.id);
  }

  visibleCount(): number {
    this.purgeExpired();
    return this.visible.length;
  }

  private show(type: NotificationType, detail: string, summary?: string): void {
    this.purgeExpired();
    const title = summary ?? DEFAULT_SUMMARY[type];
    const key = `${type}|${title}|${detail}`;
    if (this.visible.some((v) => v.key === key)) return;

    const life = DEFAULT_LIFE[type];
    const message: ToastMessageOptions = {
      id: key,
      severity: type,
      summary: title,
      detail,
      life,
      closable: true,
    };

    if (this.visible.length >= MAX_VISIBLE) {
      this.evictOldest();
    }

    this.visible.push({ key, message, expiresAt: Date.now() + life });
    this.messages.add(message);
  }

  private evictOldest(): void {
    this.visible.shift();
    const now = Date.now();
    this.messages.clear();
    for (const v of this.visible) {
      const remaining = Math.max(v.expiresAt - now, 500);
      v.message = { ...v.message, life: remaining };
      this.messages.add(v.message);
    }
  }

  private purgeExpired(): void {
    const now = Date.now();
    this.visible = this.visible.filter((v) => v.expiresAt > now);
  }
}

/** Status já notificados pelo errorInterceptor (core/http/error.interceptor.ts). */
export function isHandledGlobally(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse &&
    (error.status === 0 || error.status === 403 || error.status === 429 || error.status >= 500)
  );
}
