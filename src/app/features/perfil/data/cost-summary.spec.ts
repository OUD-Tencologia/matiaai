import { resumoDeCusto } from './cost-summary';

describe('resumoDeCusto (spec 003, US3)', () => {
  it('custo conhecido sem pendências: só o valor', () => {
    expect(resumoDeCusto({ total_custo_brl: 1.5, total_consultas: 3, consultas_custo_pendente: 0 })).toEqual({ conhecidoBrl: 1.5, semValor: '—', notaPendentes: null });
  });

  it('parte pendente: valor conhecido + nota com a quantidade', () => {
    const r = resumoDeCusto({ total_custo_brl: 1.5, total_consultas: 5, consultas_custo_pendente: 2 });
    expect(r.conhecidoBrl).toBe(1.5);
    expect(r.notaPendentes).toBe('+ 2 consultas com custo pendente');
    expect(resumoDeCusto({ total_custo_brl: 1, total_consultas: 2, consultas_custo_pendente: 1 }).notaPendentes).toBe('+ 1 consulta com custo pendente');
  });

  it('todas pendentes: "Pendente", nunca R$ 0,00', () => {
    expect(resumoDeCusto({ total_custo_brl: 0, total_consultas: 2, consultas_custo_pendente: 2 })).toEqual({ conhecidoBrl: null, semValor: 'Pendente', notaPendentes: null });
  });

  it('zero conhecido (sem pendências) é zero de verdade', () => {
    expect(resumoDeCusto({ total_custo_brl: 0, total_consultas: 1, consultas_custo_pendente: 0 }).conhecidoBrl).toBe(0);
  });

  it('perfil não carregado ou sem total: "—"', () => {
    expect(resumoDeCusto(null)).toEqual({ conhecidoBrl: null, semValor: '—', notaPendentes: null });
    expect(resumoDeCusto({ total_custo_brl: null }).conhecidoBrl).toBeNull();
  });
});
