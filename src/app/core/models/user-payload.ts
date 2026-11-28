// Tipos globais do usuário autenticado (usados por core/auth e por várias áreas).
export type UserRole = 'SUPER-ADMIN' | 'ADMIN' | 'USER';

export interface UserPayload {
  id: string;
  nome: string;
  email: string;
  role: UserRole; 
  empresa_id: string;
  avatar_url?: string | null;
  created_at?: string;
  primeiro_acesso: boolean;
}
