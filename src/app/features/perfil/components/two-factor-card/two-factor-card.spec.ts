import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ConfirmationService } from 'primeng/api';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notification/notification.service';
import { TwoFactorCard, qrCodeSeguro } from './two-factor-card';

/** Spec 005 — US3 (research R4): o QR do 2FA só aceita imagem PNG em data URL. */
describe('TwoFactorCard — QR Code', () => {
  const PNG = 'data:image/png;base64,iVBORw0KGgo=';

  it('qrCodeSeguro aceita só data:image/png;base64', () => {
    expect(qrCodeSeguro(PNG)).toBe(PNG);
    for (const ruim of ['javascript:alert(1)', 'https://evil.example/qr.png', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/svg+xml;base64,PHN2Zz4=', '', undefined, null]) {
      expect(qrCodeSeguro(ruim as string)).withContext(String(ruim)).toBeNull();
    }
  });

  function montar(qrcode: string) {
    TestBed.configureTestingModule({
      imports: [TwoFactorCard],
      providers: [
        { provide: AuthService, useValue: { get2FASetup: () => of({ qrcode }) } },
        { provide: NotificationService, useValue: { success: () => undefined, error: () => undefined } },
        ConfirmationService,
      ],
    });
    const fixture = TestBed.createComponent(TwoFactorCard);
    fixture.componentInstance.openSetup();
    return fixture.componentInstance as unknown as { qrCodeImage: () => unknown };
  }

  it('mostra o QR quando a API manda PNG', () => {
    expect(montar(PNG).qrCodeImage()).not.toBeNull();
  });

  it('não mostra o QR quando a API manda outra coisa', () => {
    expect(montar('javascript:alert(1)').qrCodeImage()).toBeNull();
  });
});
