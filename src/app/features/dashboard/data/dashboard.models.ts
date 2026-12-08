// Spec 004 — GET /api/dashboard (contracts/api.md A.1)

export type DashboardPeriod = '7d' | '30d' | '90d' | '1y';
export type DashboardBucket = 'day' | 'week' | 'month';
export type DashboardKind = 'ask' | 'document_ask' | 'upload';

export interface DashboardTotals {
  queries: number;
  tokens: number;
  cost_brl: number;
  pending_cost_queries: number;
  active_users: number;
}

export interface DashboardSeriesPoint {
  start: string;
  queries: number;
  tokens: number;
  cost_brl: number;
  pending_cost_queries: number;
}

export interface DashboardRecentItem {
  operation_id: string;
  user: { id: string; nome: string | null };
  kind: DashboardKind | string;
  tokens: number;
  /** null = custo pendente */
  cost_brl: number | null;
  created_at: string;
}

export interface DashboardData {
  period: { key: DashboardPeriod; from: string; to: string; bucket: DashboardBucket };
  scope: { company_id: string | null; all_companies: boolean; reason: 'NO_COMPANY' | null };
  summary: DashboardTotals;
  previous: DashboardTotals;
  series: DashboardSeriesPoint[];
  recent: DashboardRecentItem[];
}

export interface DashboardCompanyOption {
  id: string;
  name: string;
}
