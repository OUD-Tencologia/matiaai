import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '@env/environment';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let backend: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DashboardService);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('get() sends the period and unwraps data', () => {
    let recebido: unknown;
    service.get('7d').subscribe((d) => (recebido = d));
    const req = backend.expectOne((r) => r.url === `${api}/api/dashboard`);
    expect(req.request.params.get('period')).toBe('7d');
    expect(req.request.params.has('company_id')).toBeFalse();
    req.flush({ success: true, data: { summary: { queries: 1 } } });
    expect(recebido).toEqual({ summary: { queries: 1 } } as never);
  });

  it('get() sends company_id only when given', () => {
    service.get('30d', 'c1').subscribe();
    const req = backend.expectOne((r) => r.url === `${api}/api/dashboard`);
    expect(req.request.params.get('company_id')).toBe('c1');
    req.flush({ success: true, data: {} });
  });

  it('companies() accepts array or { data } and returns id/name sorted', () => {
    let lista: unknown;
    service.companies().subscribe((l) => (lista = l));
    backend.expectOne(`${api}/api/companies`).flush({ data: [{ id: '2', name: 'Zeta', cnpj: 'x' }, { id: '1', name: 'Alfa' }] });
    expect(lista).toEqual([{ id: '1', name: 'Alfa' }, { id: '2', name: 'Zeta' }]);

    service.companies().subscribe((l) => (lista = l));
    backend.expectOne(`${api}/api/companies`).flush([{ id: '3', name: 'Beta' }]);
    expect(lista).toEqual([{ id: '3', name: 'Beta' }]);
  });
});
