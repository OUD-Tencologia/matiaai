// Empresa (tenant) — tipo usado por mais de uma área (empresas, usuarios, perfil).
export interface CompanyData {
  id?: string;
  name: string;
  code: string;
  cnpj: string;
  email: string;
  phone: string;
  plano: string;
  active: boolean;
  created_at?: string;
  usuarios_count: number;
  consulta_mes?: number;
}
