import { db } from "@/core/db";
import type { ChamadoLista } from "../servicos/chamados";
import { situacaoPrazo } from "../regras";
import type { LinhaChamado } from "./lista-chamados";

/** Converte chamados para as linhas da lista/quadro, resolvendo nomes dos responsáveis. */
export async function paraLinhas(chamados: ChamadoLista[]): Promise<LinhaChamado[]> {
  const uids = [...new Set(chamados.flatMap((c) => c.atribuicoes.map((a) => a.usuarioId)).filter((x): x is string => !!x))];
  const fids = [...new Set(chamados.flatMap((c) => c.atribuicoes.map((a) => a.fornecedorId)).filter((x): x is string => !!x))];
  const [us, fs] = await Promise.all([
    uids.length ? db.usuario.findMany({ where: { id: { in: uids } }, select: { id: true, nome: true } }) : [],
    fids.length ? db.fornecedor.findMany({ where: { id: { in: fids } }, select: { id: true, razaoSocial: true } }) : [],
  ]);
  const usuarios = new Map(us.map((u) => [u.id, u.nome]));
  const fornecedores = new Map(fs.map((f) => [f.id, f.razaoSocial]));
  const agora = new Date();
  return chamados.map((c) => {
    const a = c.atribuicoes[0];
    return {
      id: c.id,
      protocolo: c.protocolo,
      status: c.status,
      prioridade: c.prioridade,
      situacao: situacaoPrazo(c, agora),
      categoria: c.categoria,
      local: c.local?.nome ?? c.localTexto ?? "—",
      descricao: c.descricao,
      responsavel: a ? (a.usuarioId ? (usuarios.get(a.usuarioId) ?? null) : a.fornecedorId ? (fornecedores.get(a.fornecedorId) ?? null) : a.equipe) : null,
      criadoEm: c.createdAt.toISOString(),
      reforcos: c.reforcos,
      urgente: c.urgente,
    };
  });
}
