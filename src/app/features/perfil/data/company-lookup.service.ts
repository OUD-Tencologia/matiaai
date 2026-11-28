import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CompanyData } from '@core/models/company';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

/** Consulta (somente leitura) das empresas usada por esta área. O CRUD fica em features/empresas. */
@Injectable({ providedIn: 'root' })
export class CompanyLookupService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/api/companies`;

  getCompanies(): Observable<CompanyData[]> {
    return this.http.get<CompanyData[]>(this.api);
  }
}
