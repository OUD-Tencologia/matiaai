import { Component, DestroyRef, ElementRef, OnDestroy, OnInit, computed, effect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Chart, registerables } from 'chart.js';
import { SelectModule } from 'primeng/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '@core/auth/auth.service';
import { matiaTokens as t } from '@core/theme/matia-tokens';
import { withAlpha } from '@core/theme/color';
import { Badge, BadgeSeverity } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Card } from '@shared/ui/card/card';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { EmptyState } from '@shared/ui/empty-state/empty-state';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Skeleton } from '@shared/ui/skeleton/skeleton';
import { DashboardService } from '../../data/dashboard.service';
import {
  DashboardBucket,
  DashboardCompanyOption,
  DashboardData,
  DashboardPeriod,
  DashboardRecentItem,
} from '../../data/dashboard.models';

Chart.register(...registerables);

type Tone = 'blue' | 'gold' | 'green' | 'purple';
type TrendClass = 'trend-up' | 'trend-down' | 'trend-neutral';

export interface SummaryCard {
  icon: string;
  tone: Tone;
  label: string;
  value: string;
  detail: string | null;
  trend: string;
  trendClass: TrendClass;
}

interface RecentRow {
  id: string;
  usuario: string;
  tipo: string;
  severity: BadgeSeverity;
  tokens: string;
  custo: string;
  pendente: boolean;
  data: string;
}

const NUM = new Intl.NumberFormat('pt-BR');
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const PCT = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

const TIPOS: Record<string, { label: string; severity: BadgeSeverity }> = {
  ask: { label: 'Pergunta', severity: 'info' },
  document_ask: { label: 'Pergunta ao documento', severity: 'accent' },
  upload: { label: 'Envio de documento', severity: 'success' },
};

const ROTULO_PERIODO: Record<DashboardPeriod, string> = {
  '7d': 'Últimos 7 dias',
  '30d': 'Últimos 30 dias',
  '90d': 'Últimos 90 dias (por semana)',
  '1y': 'Último ano (por mês)',
};

@Component({
  selector: 'app-dashboard',
  imports: [Button, PageHeader, Card, Badge, DataTable, CellDirective, EmptyState, Skeleton, SelectModule, FormsModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly service = inject(DashboardService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private chart: Chart | null = null;

  readonly periodos: { label: string; value: DashboardPeriod }[] = [
    { label: '7d', value: '7d' },
    { label: '30d', value: '30d' },
    { label: '90d', value: '90d' },
    { label: '1a', value: '1y' },
  ];

  readonly colunasHistorico: DataTableColumn[] = [
    { field: 'usuario', header: 'Usuário' },
    { field: 'tipo', header: 'Tipo' },
    { field: 'tokens', header: 'Tokens', align: 'right' },
    { field: 'custo', header: 'Custo', align: 'right' },
    { field: 'data', header: 'Data' },
  ];

  readonly periodo = signal<DashboardPeriod>('30d');
  readonly empresaId = signal<string | null>(null);
  readonly empresas = signal<DashboardCompanyOption[]>([]);
  readonly carregando = signal(true);
  readonly erro = signal(false);
  readonly dados = signal<DashboardData | null>(null);

  readonly superAdmin = computed(() => this.auth.currentUser()?.role === 'SUPER-ADMIN');
  readonly semEmpresa = computed(() => this.dados()?.scope.reason === 'NO_COMPANY');
  readonly vazio = computed(() => {
    const d = this.dados();
    return !!d && !this.semEmpresa() && d.summary.queries === 0 && d.previous.queries === 0;
  });
  readonly subtituloSerie = computed(() => ROTULO_PERIODO[this.periodo()]);

  readonly cards = computed<SummaryCard[]>(() => {
    const d = this.dados();
    if (!d) return [];
    const { summary: s, previous: p } = d;
    return [
      { icon: 'pi pi-file', tone: 'blue', label: 'Consultas', value: NUM.format(s.queries), detail: null, ...tendencia(s.queries, p.queries) },
      { icon: 'pi pi-bolt', tone: 'gold', label: 'Tokens', value: NUM.format(s.tokens), detail: null, ...tendencia(s.tokens, p.tokens) },
      {
        icon: 'pi pi-wallet',
        tone: 'green',
        label: 'Custo conhecido',
        value: BRL.format(s.cost_brl),
        detail: s.pending_cost_queries > 0 ? `+ ${NUM.format(s.pending_cost_queries)} com custo pendente` : null,
        ...tendencia(s.cost_brl, p.cost_brl),
      },
      { icon: 'pi pi-users', tone: 'purple', label: 'Usuários ativos', value: NUM.format(s.active_users), detail: null, ...tendencia(s.active_users, p.active_users) },
    ];
  });

  readonly historico = computed<RecentRow[]>(() => (this.dados()?.recent ?? []).map(linhaRecente));

  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('serieCanvas');

  constructor() {
    // Redesenha o gráfico quando chegam dados novos e o canvas está na tela
    effect(() => {
      const el = this.canvas()?.nativeElement;
      const d = this.dados();
      if (el && d) this.desenhar(el, d);
    });
  }

  ngOnInit(): void {
    Chart.defaults.color = t.color.text.muted;
    if (this.superAdmin()) {
      this.service
        .companies()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({ next: (lista) => this.empresas.set(lista), error: () => this.empresas.set([]) });
    }
    this.carregar();
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  selecionarPeriodo(p: DashboardPeriod): void {
    if (p === this.periodo()) return;
    this.periodo.set(p);
    this.carregar();
  }

  selecionarEmpresa(id: string | null): void {
    this.empresaId.set(id ?? null);
    this.carregar();
  }

  carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.service
      .get(this.periodo(), this.superAdmin() ? this.empresaId() : null)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (d) => {
          this.dados.set(d);
          this.carregando.set(false);
        },
        error: () => {
          this.dados.set(null);
          this.erro.set(true);
          this.carregando.set(false);
        },
      });
  }

  private desenhar(el: HTMLCanvasElement, d: DashboardData): void {
    this.chart?.destroy();
    const ouro = t.color.gold[700];
    const verde = t.color.success[500];
    const grade = withAlpha(ouro, 0.08);
    this.chart = new Chart(el, {
      type: 'bar',
      data: {
        labels: d.series.map((s) => rotuloIntervalo(s.start, d.period.bucket)),
        datasets: [
          {
            type: 'bar',
            label: 'Consultas',
            data: d.series.map((s) => s.queries),
            backgroundColor: withAlpha(ouro, 0.6),
            borderColor: withAlpha(ouro, 0.9),
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y',
          },
          {
            type: 'line',
            label: 'Custo (R$)',
            data: d.series.map((s) => s.cost_brl),
            borderColor: verde,
            backgroundColor: withAlpha(verde, 0.15),
            borderWidth: 2,
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.3,
            yAxisID: 'y1',
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { legend: { display: true, labels: { boxWidth: 10, padding: 16 } } },
        scales: {
          x: { grid: { color: grade }, ticks: { maxTicksLimit: 10 } },
          y: { grid: { color: grade }, beginAtZero: true, position: 'left', ticks: { precision: 0 } },
          y1: { grid: { display: false }, beginAtZero: true, position: 'right' },
        },
      },
    });
  }
}

/** Variação contra o período anterior. Mais consultas/tokens/custo não é "bom" nem "ruim": só a direção. */
export function tendencia(atual: number, anterior: number): { trend: string; trendClass: TrendClass } {
  if (anterior === 0) {
    return atual === 0
      ? { trend: '→ Sem uso nos dois períodos', trendClass: 'trend-neutral' }
      : { trend: '↑ Sem uso no período anterior', trendClass: 'trend-up' };
  }
  const variacao = ((atual - anterior) / anterior) * 100;
  if (Math.abs(variacao) < 0.5) return { trend: '→ Estável vs período anterior', trendClass: 'trend-neutral' };
  const seta = variacao > 0 ? '↑' : '↓';
  return {
    trend: `${seta} ${PCT.format(Math.abs(variacao))}% vs período anterior`,
    trendClass: variacao > 0 ? 'trend-up' : 'trend-down',
  };
}

function linhaRecente(r: DashboardRecentItem): RecentRow {
  const tipo = TIPOS[r.kind] ?? { label: r.kind, severity: 'neutral' as BadgeSeverity };
  return {
    id: r.operation_id,
    usuario: r.user.nome ?? 'Usuário removido',
    tipo: tipo.label,
    severity: tipo.severity,
    tokens: NUM.format(r.tokens),
    custo: r.cost_brl === null ? 'Pendente' : BRL.format(r.cost_brl),
    pendente: r.cost_brl === null,
    data: new Date(r.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
  };
}

function rotuloIntervalo(inicio: string, bucket: DashboardBucket): string {
  const d = new Date(inicio);
  if (bucket === 'month') return d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' });
  const dia = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return bucket === 'week' ? `sem. ${dia}` : dia;
}
