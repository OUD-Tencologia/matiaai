import { ChangeDetectionStrategy, Component, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeUrl } from '@angular/platform-browser';
import { InputOtpModule } from 'primeng/inputotp';
import { AuthService } from '@core/auth/auth.service';
import { Setup2FAResponse } from '@core/auth/auth.models';
import { NotificationService } from '@core/notification/notification.service';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { Modal } from '@shared/ui/modal/modal';
import { Spinner } from '@shared/ui/spinner/spinner';

/**
 * Spec 005 (research R4): o QR vem da API como `data:image/png;base64,…` (gerado pelo backend). Qualquer outro
 * valor é descartado antes do bypass do sanitizador.
 */
export function qrCodeSeguro(valor: string | null | undefined): string | null {
  return typeof valor === 'string' && valor.startsWith('data:image/png;base64,') ? valor : null;
}

/** Cartão de 2FA do perfil, com os modais de ativação (QR Code) e desativação. */
@Component({
  selector: 'app-two-factor-card',
  imports: [FormsModule, InputOtpModule, Badge, Button, Card, Modal, Spinner],
  templateUrl: './two-factor-card.html',
  styleUrl: './two-factor-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TwoFactorCard {
  private readonly authService = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly sanitizer = inject(DomSanitizer);

  /** 2FA ativo (two-way: `[(enabled)]`). */
  readonly enabled = model(false);

  protected readonly busy = signal(false);

  protected readonly showSetup = signal(false);
  protected readonly showDisable = signal(false);
  protected readonly qrCodeImage = signal<SafeUrl | null>(null);
  protected readonly setupOtpValue = signal('');
  protected readonly disableOtpValue = signal('');

  openSetup(): void {
    this.showSetup.set(true);
    this.setupOtpValue.set('');
    this.qrCodeImage.set(null);

    this.authService.get2FASetup().subscribe({
      next: (res: Setup2FAResponse) => {
        // O backend pode mandar `qrcode` ou `qrCodeDataUrl`.
        const rawData = qrCodeSeguro(res.qrcode || (res as any).qrCodeDataUrl);
        if (rawData) this.qrCodeImage.set(this.sanitizer.bypassSecurityTrustUrl(rawData));
      },
      error: (err) => {
        this.showSetup.set(false);
        this.notify.httpError(err, 'Erro ao gerar QR Code.', 'Falha');
      },
    });
  }

  confirmEnable(): void {
    if (this.setupOtpValue().length < 6) return;
    this.busy.set(true);
    this.authService.enable2FA(this.setupOtpValue()).subscribe({
      next: () => {
        this.busy.set(false);
        this.enabled.set(true);
        this.showSetup.set(false);
        this.notify.success('Autenticação 2FA ativada com sucesso!', 'Segurança');
      },
      error: (err) => {
        this.busy.set(false);
        this.setupOtpValue.set('');
        this.notify.httpError(err, err.error?.message || 'Código inválido ou expirado.', 'Código inválido');
      },
    });
  }

  openDisable(): void {
    this.showDisable.set(true);
    this.disableOtpValue.set('');
  }

  confirmDisable(): void {
    if (this.disableOtpValue().length < 6) return;
    this.busy.set(true);
    this.authService.disable2FA(this.disableOtpValue()).subscribe({
      next: () => {
        this.busy.set(false);
        this.enabled.set(false);
        this.showDisable.set(false);
        this.notify.info('Autenticação 2FA foi desativada com segurança.', 'Aviso');
      },
      error: (err) => {
        this.busy.set(false);
        this.disableOtpValue.set('');
        this.notify.httpError(err, err.error?.message || 'Código inválido ou expirado.', 'Erro');
      },
    });
  }
}
