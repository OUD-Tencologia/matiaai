import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '@env/environment';
import { Observable, map } from 'rxjs';
import { DashboardCompanyOption, DashboardData, DashboardPeriod } from './dashboard.models';

/** Dados do painel (spec 004). A lista de empresas é só para o filtro do SUPER-ADMIN. */
@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  get(period: DashboardPeriod, companyId?: string | null): Observable<DashboardData> {
    let params = new HttpParams().set('period', period);
    if (companyId) params = params.set('company_id', companyId);
    return this.http
      .get<{ success: boolean; data: DashboardData }>(`${this.api}/api/dashboard`, { params })
      .pipe(map((res) => res.data));
  }

  companies(): Observable<DashboardCompanyOption[]> {
    return this.http.get<unknown>(`${this.api}/api/companies`).pipe(
      map((res) => {
        const lista = Array.isArray(res) ? res : ((res as { data?: unknown[] } | null)?.data ?? []);
        return (lista as Array<{ id?: string; name?: string }>)
          .filter((c): c is { id: string; name: string } => typeof c.id === 'string' && typeof c.name === 'string')
          .map((c) => ({ id: c.id, name: c.name }))
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      }),
    );
  }
}
