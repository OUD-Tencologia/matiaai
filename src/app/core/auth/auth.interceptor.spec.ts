import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: jasmine.SpyObj<AuthService>;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['getToken', 'refreshToken', 'logout']);
    auth.getToken.and.returnValue('token-velho');
    auth.refreshToken.and.returnValue(of({ token: 'token-novo' }) as any);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('depois de um 401 com refresh, repete a pergunta com a MESMA Idempotency-Key e o mesmo corpo (spec 003)', () => {
    const corpo = { question: 'Qual o prazo?' };
    let resposta: unknown;
    http
      .post('/api/matia/ask', corpo, { headers: { 'Idempotency-Key': 'a'.repeat(32) } })
      .subscribe((r) => (resposta = r));

    const primeira = backend.expectOne('/api/matia/ask');
    expect(primeira.request.headers.get('Authorization')).toBe('Bearer token-velho');
    primeira.flush({ error: 'expirado' }, { status: 401, statusText: 'Unauthorized' });

    const repetida = backend.expectOne('/api/matia/ask');
    expect(repetida.request.headers.get('Authorization')).toBe('Bearer token-novo');
    expect(repetida.request.headers.get('Idempotency-Key')).toBe('a'.repeat(32));
    expect(repetida.request.body).toEqual(corpo);
    repetida.flush({ answer: 'ok' });

    expect(auth.refreshToken).toHaveBeenCalledTimes(1);
    expect(resposta).toEqual({ answer: 'ok' });
  });
});
