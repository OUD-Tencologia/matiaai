import { Component, OnInit, AfterViewInit, OnDestroy } from '@angular/core';
import { Chart, registerables } from 'chart.js';
import { Button } from '@shared/ui/button/button';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { Card } from '@shared/ui/card/card';
import { Badge, BadgeSeverity } from '@shared/ui/badge/badge';
import { DataTable, DataTableColumn } from '@shared/ui/data-table/data-table';
import { CellDirective } from '@shared/ui/data-table/cell.directive';
import { matiaTokens as t } from '@core/theme/matia-tokens';
import { withAlpha } from '@core/theme/color';

Chart.register(...registerables);

interface SummaryCard {
  icon: string;
  tone: 'blue' | 'gold' | 'green' | 'purple';
  label: string;
  value: string;
  suffix: string;
  trend: string;
  trendClass: string;
}

interface AreaLegend {
  label: string;
  cor: string;
  pct: number;
}

interface Historico {
  id: number;
  usuario: string;
  area: string;
  severity: BadgeSeverity;
  tokens: string;
  data: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [Button, PageHeader, Card, Badge, DataTable, CellDirective],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard implements OnInit, AfterViewInit, OnDestroy {
  private readonly charts: Chart[] = [];

  readonly colunasHistorico: DataTableColumn[] = [
    { field: 'usuario', header: 'Usuário' },
    { field: 'area', header: 'Área' },
    { field: 'tokens', header: 'Tokens', align: 'right' },
    { field: 'data', header: 'Data' },
  ];


  periodoAtivo = '30d';

  periodos = [
    { label: '7d', value: '7d' },
    { label: '30d', value: '30d' },
    { label: '90d', value: '90d' },
    { label: '1a', value: '1a' },
  ];

  summaryCards: SummaryCard[] = [
    { icon: 'pi pi-file', tone: 'blue', label: 'Total de Consultas', value: '1.847', suffix: '', trend: '↑ 12% vs mês anterior', trendClass: 'trend-up' },
    { icon: 'pi pi-bolt', tone: 'gold', label: 'Tokens Consumidos', value: '4.2', suffix: 'M', trend: '↑ 8% vs mês anterior', trendClass: 'trend-up' },
    { icon: 'pi pi-wallet', tone: 'green', label: 'Custo Financeiro', value: 'R$ 318', suffix: ',40', trend: '↑ 5% vs mês anterior', trendClass: 'trend-down' },
    { icon: 'pi pi-users', tone: 'purple', label: 'Usuários Ativos', value: '43', suffix: '', trend: '→ Estável', trendClass: 'trend-neutral' },
  ];

  areaLegend: AreaLegend[] = [
    { label: 'Tributário',    cor: t.color.gold[700], pct: 34 },
    { label: 'Trabalhista',   cor: t.color.success[500], pct: 26 },
    { label: 'Civil',         cor: t.color.accent[500], pct: 20 },
    { label: 'Administrativo',cor: t.color.info[500], pct: 14 },
    { label: 'Penal',         cor: t.color.danger[400], pct: 6  },
  ];

  historico: Historico[] = [
    { id: 1, usuario: 'Francisco N.', area: 'Tributário',    severity: 'warn', tokens: '2.340', data: 'Hoje, 14h22'    },
    { id: 2, usuario: 'Ana Paula R.', area: 'Trabalhista',   severity: 'success', tokens: '1.890', data: 'Hoje, 11h05'    },
    { id: 3, usuario: 'Carlos M.',    area: 'Civil',         severity: 'accent', tokens: '3.120', data: 'Ontem, 16h48'   },
    { id: 4, usuario: 'Beatriz S.',   area: 'Administrativo',severity: 'info', tokens: '980',   data: 'Ontem, 09h30'   },
    { id: 5, usuario: 'Roberto L.',   area: 'Penal',         severity: 'danger', tokens: '4.210', data: '22/06, 15h12'   },
  ];

  ngOnInit() {
    Chart.defaults.color = t.color.text.muted;
    Chart.defaults.font = { family: 'Barlow', size: 11 } as any;
  }

  ngAfterViewInit() {
    this.initConsultasChart();
    this.initAreaChart();
    this.initTokensChart();
  }

  ngOnDestroy() {
    this.charts.forEach((c) => c.destroy());
  }

  private initConsultasChart() {
    const labels: string[] = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
    }
    const data = labels.map(() => Math.floor(Math.random() * 80) + 20);

    this.charts.push(new Chart('consultasChart', {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Consultas',
          data,
          borderColor: t.color.gold[700],
          backgroundColor: withAlpha(t.color.gold[700], 0.08),
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: t.color.gold[700],
          tension: 0.4,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: withAlpha(t.color.gold[700], 0.08) }, ticks: { maxTicksLimit: 8 } },
          y: { grid: { color: withAlpha(t.color.gold[700], 0.08) }, beginAtZero: true }
        }
      }
    }));
  }

  private initAreaChart() {
    this.charts.push(new Chart('areaChart', {
      type: 'doughnut',
      data: {
        labels: this.areaLegend.map(a => a.label),
        datasets: [{
          data: this.areaLegend.map(a => a.pct),
          backgroundColor: this.areaLegend.map((a) => withAlpha(a.cor, 0.85)),
          borderColor: t.color.bg.surface,
          borderWidth: 2,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '72%',
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed}%` } }
        }
      }
    }));
  }

  private initTokensChart() {
    const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun'];
    this.charts.push(new Chart('tokensChart', {
      type: 'bar',
      data: {
        labels: meses,
        datasets: [
          {
            label: 'Tokens (K)',
            data: [320, 410, 380, 490, 560, 420],
            backgroundColor: withAlpha(t.color.gold[700], 0.6),
            borderColor: withAlpha(t.color.gold[700], 0.9),
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            label: 'Custo (R$)',
            data: [48, 62, 57, 74, 84, 63],
            backgroundColor: withAlpha(t.color.success[500], 0.4),
            borderColor: withAlpha(t.color.success[500], 0.8),
            borderWidth: 1,
            borderRadius: 4,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: true, labels: { boxWidth: 10, padding: 16 } } },
        scales: {
          x:  { grid: { color: withAlpha(t.color.gold[700], 0.08) } },
          y:  { grid: { color: withAlpha(t.color.gold[700], 0.08) }, beginAtZero: true, position: 'left' },
          y1: { grid: { display: false }, beginAtZero: true, position: 'right' }
        }
      }
    }));
  }
}
