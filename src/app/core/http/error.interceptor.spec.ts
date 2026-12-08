import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@core/notification/notification.service';
import { errorInterceptor } from './error.interceptor';
import { SKIP_GLOBAL_ERROR } from './http-context';

describe('errorInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let notify: jasmine.SpyObj<NotificationService>;

  beforeEach(() => {
    notify = jasmine.createSpyObj<NotificationService>('NotificationService', ['error', 'warn']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        { provide: NotificationService, useValue: notify },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  function failWith(status: number, url = '/api/x', context?: HttpContext): unknown {
    let received: unknown;
    http.get(url, { context }).subscribe({ error: (e) => (received = e) });
    const req = backend.expectOne(url);
    if (status === 0) {
      req.error(new ProgressEvent('error'), { status: 0, statusText: 'Unknown Error' });
    } else {
      req.flush({ message: 'x' }, { status, statusText: 'err' });
    }
    return received;
  }

  it('notifies "sem conexão" on status 0 and still propagates the error', () => {
    const err = failWith(0);
    expect(notify.error).toHaveBeenCalledWith('Sem conexão com o servidor.');
    expect(err).toBeTruthy();
  });

  it('notifies on 403, 429 and 5xx', () => {
    failWith(403);
    expect(notify.error).toHaveBeenCalledWith('Você não tem permissão para esta ação.');
    failWith(429);
    expect(notify.warn).toHaveBeenCalledWith('x');
    failWith(503);
    expect(notify.error).toHaveBeenCalledWith('Erro interno. Tente novamente.');
  });

  it('on 429 shows the server message (with the wait time) when there is one', () => {
    let received: unknown;
    http.get('/api/auth/login').subscribe({ error: (e) => (received = e) });
    backend.expectOne('/api/auth/login').flush(
      { success: false, error: { code: 'ERR_7000', message: 'Muitas tentativas. Tente novamente em 15 minutos.', details: { retry_after_seconds: 900 } } },
      { status: 429, statusText: 'Too Many Requests' },
    );
    expect(notify.warn).toHaveBeenCalledWith('Muitas tentativas. Tente novamente em 15 minutos.');
    expect(received).toBeTruthy();
  });

  it('on 429 without a server message falls back to the generic text', () => {
    let received: unknown;
    http.get('/api/y').subscribe({ error: (e) => (received = e) });
    backend.expectOne('/api/y').flush(null, { status: 429, statusText: 'Too Many Requests' });
    expect(notify.warn).toHaveBeenCalledWith('Muitas tentativas. Aguarde alguns instantes.');
    expect(received).toBeTruthy();
  });

  it('leaves business errors (400/401/404/409/422) to the screen', () => {
    [400, 401, 404, 409, 422].forEach((s) => failWith(s));
    expect(notify.error).not.toHaveBeenCalled();
    expect(notify.warn).not.toHaveBeenCalled();
  });

  it('respects SKIP_GLOBAL_ERROR', () => {
    failWith(500, '/api/y', new HttpContext().set(SKIP_GLOBAL_ERROR, true));
    expect(notify.error).not.toHaveBeenCalled();
  });
});
