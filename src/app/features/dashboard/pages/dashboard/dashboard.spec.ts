import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AuthService } from '@core/auth/auth.service';
import { Observable, of, throwError } from 'rxjs';
import { DashboardData } from '../../data/dashboard.models';
import { DashboardService } from '../../data/dashboard.service';
import { Dashboard, tendencia } from './dashboard';

const zeros = { queries: 0, tokens: 0, cost_brl: 0, pending_cost_queries: 0, active_users: 0 };

function resposta(parcial: Partial<DashboardData> = {}): DashboardData {
  return {
    period: { key: '30d', from: '2026-11-08T15:00:00.000Z', to: '2026-12-08T15:00:00.000Z', bucket: 'day' },
    scope: { company_id: 'c1', all_companies: false, reason: null },
    summary: { queries: 6, tokens: 48211, cost_brl: 1.2149, pending_cost_queries: 2, active_users: 1 },
    previous: { queries: 3, tokens: 48211, cost_brl: 2.5, pending_cost_queries: 0, active_users: 1 },
    series: [
      { start: '2026-12-07T04:00:00.000Z', queries: 2, tokens: 100, cost_brl: 0.5, pending_cost_queries: 0 },
      { start: '2026-12-08T04:00:00.000Z', queries: 4, tokens: 48111, cost_brl: 0.7149, pending_cost_queries: 2 },
    ],
    recent: [
      { operation_id: 'o1', user: { id: 'u1', nome: 'Aceite Usuária A' }, kind: 'ask', tokens: 9120, cost_brl: 0.5373, created_at: '2026-12-08T18:10:02.000Z' },
      { operation_id: 'o2', user: { id: 'u1', nome: 'Aceite Usuária A' }, kind: 'document_ask', tokens: 50, cost_brl: null, created_at: '2026-12-08T17:00:00.000Z' },
    ],
    ...parcial,
  };
}

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let service: jasmine.SpyObj<DashboardService>;

  async function montar(role: string, get: Observable<DashboardData> = of(resposta())) {
    service = jasmine.createSpyObj<DashboardService>('DashboardService', ['get', 'companies']);
    service.get.and.returnValue(get);
    service.companies.and.returnValue(of([{ id: 'c1', name: 'Escritório A' }]));
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideNoopAnimations(),
        { provide: DashboardService, useValue: service },
        { provide: AuthService, useValue: { currentUser: signal({ role }) } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
  }

  const texto = (): string => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows the numbers and the change vs the previous period', async () => {
    await montar('ADMIN');
    expect(service.get).toHaveBeenCalledWith('30d', null);
    const t = texto();
    expect(t).toContain('48.211');
    expect(t).toContain('↑ 100% vs período anterior');
    expect(t).toContain('→ Estável vs período anterior');
    expect(t).toMatch(/R\$\s?1,21/);
    expect(t).toContain('Aceite Usuária A');
  });

  it('keeps pending cost apart from the known cost', async () => {
    await montar('ADMIN');
    const t = texto();
    expect(t).toContain('+ 2 com custo pendente');
    expect(t).toContain('Pendente');
  });

  it('shows the company filter only to SUPER-ADMIN', async () => {
    await montar('ADMIN');
    expect(fixture.nativeElement.querySelector('p-select')).toBeNull();
    expect(service.companies).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    await montar('SUPER-ADMIN');
    expect(fixture.nativeElement.querySelector('p-select')).not.toBeNull();
    expect(service.companies).toHaveBeenCalledTimes(1);
  });

  it('SUPER-ADMIN choosing a company reloads with company_id', async () => {
    await montar('SUPER-ADMIN');
    fixture.componentInstance.selecionarEmpresa('c1');
    expect(service.get).toHaveBeenCalledWith('30d', 'c1');
  });

  it('changing the period calls the API with the new period', async () => {
    await montar('ADMIN');
    const botoes = Array.from(fixture.nativeElement.querySelectorAll('.period-selector button')) as HTMLButtonElement[];
    botoes.find((b) => b.textContent?.trim() === '7d')!.click();
    fixture.detectChanges();
    expect(service.get).toHaveBeenCalledWith('7d', null);
    botoes.find((b) => b.textContent?.trim() === '1a')!.click();
    expect(service.get).toHaveBeenCalledWith('1y', null);
  });

  it('shows the empty state when there is no usage', async () => {
    await montar('ADMIN', of(resposta({ summary: zeros, previous: zeros, recent: [] })));
    expect(texto()).toContain('Nenhuma consulta no período');
    expect(fixture.nativeElement.querySelector('canvas')).toBeNull();
  });

  it('explains NO_COMPANY instead of showing numbers', async () => {
    await montar('ADMIN', of(resposta({ scope: { company_id: null, all_companies: false, reason: 'NO_COMPANY' }, summary: zeros, previous: zeros, recent: [] })));
    expect(texto()).toContain('Seu usuário não está vinculado a uma empresa');
    expect(fixture.nativeElement.querySelector('.summary-grid')).toBeNull();
  });

  it('shows an error state with retry', async () => {
    await montar('ADMIN', throwError(() => new Error('x')));
    expect(texto()).toContain('Não foi possível carregar o painel');
    service.get.and.returnValue(of(resposta()));
    const botao = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((b) => b.textContent?.includes('Tentar de novo'))!;
    botao.click();
    fixture.detectChanges();
    expect(service.get).toHaveBeenCalledTimes(2);
    expect(texto()).toContain('48.211');
  });

  it('has no hard-coded sample data left', async () => {
    await montar('ADMIN');
    const t = texto();
    for (const fixo of ['Francisco N.', '1.847', 'Tributário', 'área jurídica']) expect(t).not.toContain(fixo);
  });
});

describe('tendencia', () => {
  it('handles zero in the previous period', () => {
    expect(tendencia(0, 0).trendClass).toBe('trend-neutral');
    expect(tendencia(5, 0).trend).toBe('↑ Sem uso no período anterior');
  });

  it('computes the percentage and direction', () => {
    expect(tendencia(150, 100)).toEqual({ trend: '↑ 50% vs período anterior', trendClass: 'trend-up' });
    expect(tendencia(50, 100)).toEqual({ trend: '↓ 50% vs período anterior', trendClass: 'trend-down' });
  });
});
