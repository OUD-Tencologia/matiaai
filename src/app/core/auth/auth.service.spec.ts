import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';
import { NotificationService } from '@core/notification/notification.service';

/** Spec 005 — US6 (research R9): a troca de senha devolve um token novo, que substitui o anterior. */
describe('AuthService — troca de senha', () => {
  let service: AuthService;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('matia_token', 'token-velho');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: NotificationService, useValue: { resetSession: () => undefined } },
      ],
    });
    service = TestBed.inject(AuthService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    backend.verify();
    localStorage.removeItem('matia_token');
  });

  it('change-password guarda o token novo (com cookie: withCredentials)', () => {
    service.changePassword({ currentPassword: 'a', newPassword: 'bbbbbb' } as any).subscribe();
    const req = backend.expectOne((r) => r.url.endsWith('/api/auth/change-password'));
    expect(req.request.withCredentials).toBeTrue();
    req.flush({ success: true, message: 'ok', token: 'token-novo' });
    expect(localStorage.getItem('matia_token')).toBe('token-novo');
  });

  it('first-access guarda o token novo', () => {
    service.changeFirstAccessPassword({ currentPassword: 'a', newPassword: 'bbbbbb' } as any).subscribe();
    backend.expectOne((r) => r.url.endsWith('/api/auth/first-access')).flush({ success: true, message: 'ok', token: 'token-novo' });
    expect(localStorage.getItem('matia_token')).toBe('token-novo');
  });

  it('sem token na resposta, mantém o atual', () => {
    service.changePassword({ currentPassword: 'a', newPassword: 'bbbbbb' } as any).subscribe();
    backend.expectOne((r) => r.url.endsWith('/api/auth/change-password')).flush({ success: true, message: 'ok' });
    expect(localStorage.getItem('matia_token')).toBe('token-velho');
  });
});
