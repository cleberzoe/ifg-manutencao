import { db } from "@/core/db";
import { achatarArvore, arvoreDeLocais } from "@/core/locais/servico";
import { responsaveisPossiveis } from "./chamados";

export async function opcoesServico() {
  const [arv, tecnicos, fornecedores] = await Promise.all([
    arvoreDeLocais(true),
    responsaveisPossiveis(),
    db.fornecedor.findMany({ where: { ativo: true }, orderBy: { razaoSocial: "asc" }, select: { id: true, razaoSocial: true } }),
  ]);
  return {
    locais: achatarArvore(arv).map((l) => ({ id: l.id, rotulo: l.nome, nivel: l.nivel, selecionavel: true })),
    tecnicos,
    fornecedores: fornecedores.map((f) => ({ id: f.id, nome: f.razaoSocial })),
  };
}

/** Converte Date para o valor de <input type="datetime-local"> no horário de Brasília. */
export function paraInputLocal(d: Date) {
  return new Date(d.getTime() - 3 * 3_600_000).toISOString().slice(0, 16);
}
