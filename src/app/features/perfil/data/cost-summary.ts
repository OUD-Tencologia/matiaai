/**
 * Custo exibido no perfil (spec 003, US3). O total soma só os custos conhecidos; as consultas cujo
 * custo o motor de IA ainda não informou ficam à parte, como "pendente" — nunca como R$ 0,00.
 */
export interface CostSummary {
  /** valor conhecido em BRL, ou null quando nada é conhecido (mostrar "Pendente"/"—") */
  conhecidoBrl: number | null;
  /** texto quando o valor não é conhecido: "Pendente" (há consultas sem custo) ou "—" (sem dados) */
  semValor: string;
  /** nota "+ N consultas com custo pendente", ou null */
  notaPendentes: string | null;
}

export function resumoDeCusto(
  perfil: { total_custo_brl?: number | null; total_consultas?: number | null; consultas_custo_pendente?: number | null } | null | undefined,
): CostSummary {
  if (!perfil) return { conhecidoBrl: null, semValor: '—', notaPendentes: null };
  const pendentes = Number(perfil.consultas_custo_pendente) || 0;
  const consultas = Number(perfil.total_consultas) || 0;
  const total = perfil.total_custo_brl == null ? null : Number(perfil.total_custo_brl);

  // Todas as consultas sem custo conhecido: o "0" do banco não é um valor, é ausência dele
  const nadaConhecido = total === null || (pendentes > 0 && pendentes >= consultas && total === 0);
  const nota = pendentes > 0 ? `+ ${pendentes} ${pendentes === 1 ? 'consulta' : 'consultas'} com custo pendente` : null;

  return {
    conhecidoBrl: nadaConhecido ? null : total,
    semValor: pendentes > 0 ? 'Pendente' : '—',
    notaPendentes: nadaConhecido && pendentes > 0 ? null : nota,
  };
}
