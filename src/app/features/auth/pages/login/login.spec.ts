import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { NotificationService } from '@core/notification/notification.service';
import { MessageService } from 'primeng/api';
import { NEVER, of, throwError } from 'rxjs';
import { Login } from './login';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let auth: jasmine.SpyObj<AuthService>;
  let notify: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['login']);
    auth.login.and.returnValue(
      of({ success: true, message: 'ok', token: 't', user: { id: '1', nome: 'A', email: 'a@a.com', role: 'USER', empresa_id: 'e', primeiro_acesso: false } }),
    );
    notify = jasmine.createSpyObj<NotificationService>('NotificationService', ['success', 'info', 'error', 'resetSession']);
    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        MessageService,
        { provide: AuthService, useValue: auth },
        { provide: NotificationService, useValue: notify },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Login);
    fixture.componentInstance.loginForm.setValue({ email: 'a@a.com', profile_password: '123456' });
    fixture.detectChanges();
  });

  const submitButton = (): HTMLButtonElement =>
    fixture.nativeElement.querySelector('button[type="submit"]');

  it('calls AuthService.login exactly once when the submit button is clicked', () => {
    submitButton().click();
    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenCalledTimes(1);
  });

  it('calls AuthService.login exactly once on Enter (form submit)', () => {
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit'));
    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  it('blocks a new submit while the request is pending', () => {
    auth.login.and.returnValue(NEVER);
    submitButton().click();
    fixture.detectChanges();
    submitButton().click();
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    form.dispatchEvent(new Event('submit'));
    expect(auth.login).toHaveBeenCalledTimes(1);
    expect(submitButton().disabled).toBeTrue();
  });

  it('shows the server message from the error envelope (e.g. 429 with the wait time)', () => {
    auth.login.and.returnValue(
      throwError(() => new HttpErrorResponse({
        status: 429,
        error: { success: false, error: { code: 'ERR_7000', message: 'Muitas tentativas. Tente novamente em 15 minutos.' } },
      })),
    );
    submitButton().click();
    expect(fixture.componentInstance.errorMessage()).toBe('Muitas tentativas. Tente novamente em 15 minutos.');
  });

  it('falls back to the generic text when the server sends no message', () => {
    auth.login.and.returnValue(throwError(() => new HttpErrorResponse({ status: 500, error: null })));
    submitButton().click();
    expect(fixture.componentInstance.errorMessage()).toBe('Erro ao tentar fazer login. Verifique suas credenciais.');
  });
});
