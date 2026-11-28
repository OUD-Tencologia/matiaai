import { ProfileRole } from './profile.models';

export interface Opcao<T = string> {
  label: string;
  value: T;
}

export const ROLE_OPTIONS: Opcao<ProfileRole>[] = [
  { label: 'Administrador (ADMIN)', value: 'ADMIN' },
  { label: 'Usuário (USER)', value: 'USER' },
];

/** Super-Admin só aparece (desabilitado) quando o usuário editado já é Super-Admin. */
export const ROLE_OPTIONS_SUPER_ADMIN: Opcao<ProfileRole>[] = [
  { label: 'Super Administrador (SUPER-ADMIN)', value: 'SUPER-ADMIN' },
  ...ROLE_OPTIONS,
];

/** "2005-02-02" ou "2005-02-02T00:00:00Z" → "02/02/2005". Outros formatos passam intactos. */
export function isoParaDataBr(valor?: string | null): string {
  if (!valor) return '';
  const data = String(valor).split('T')[0];
  if (!data.includes('-')) return data;
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

/** "02/02/2005" → "2005-02-02". Outros formatos passam intactos. */
export function dataBrParaIso(valor?: string | null): string {
  if (!valor || !valor.includes('/')) return valor ?? '';
  const partes = valor.split('/');
  return partes.length === 3 ? `${partes[2]}-${partes[1]}-${partes[0]}` : valor;
}
