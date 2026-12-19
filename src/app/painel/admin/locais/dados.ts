import { db } from "@/core/db";
import { achatarArvore, arvoreDeLocais, ROTULO_TIPO } from "@/core/locais/servico";

export async function dadosAuxiliares(excluirId?: string) {
  const plano = achatarArvore(await arvoreDeLocais());
  const opcoesPai = plano
    .filter((l) => l.id !== excluirId && l.tipo !== "AMBIENTE")
    .map((l) => ({ id: l.id, tipo: l.tipo, rotulo: `${l.caminho} (${ROTULO_TIPO[l.tipo]})` }));
  const responsaveis = await db.servidor.findMany({ where: { ativo: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } });
  return { opcoesPai, responsaveis };
}
