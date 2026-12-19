/** Regras do fluxo de solicitação de materiais (funções puras). */
import type { StatusSolicitacao } from "@/generated/prisma/enums";
import { P } from "./permissoes";

export const ROTULO_SOLICITACAO: Record<StatusSolicitacao, string> = {
  RASCUNHO: "Rascunho",
  ENVIADA: "Enviada",
  EM_ANALISE: "Em análise pela GEAD",
  APROVADA: "Aprovada (aguardando compra)",
  RECUSADA: "Recusada",
  ATENDIDA: "Atendida",
};

const FLUXO: Record<StatusSolicitacao, StatusSolicitacao[]> = {
  RASCUNHO: ["ENVIADA"],
  ENVIADA: ["EM_ANALISE", "RECUSADA", "RASCUNHO"],
  EM_ANALISE: ["APROVADA", "RECUSADA"],
  APROVADA: ["ATENDIDA"],
  RECUSADA: [],
  ATENDIDA: [],
};

/** Quem pode mover: o solicitante envia ou retira (volta a rascunho); a GEAD analisa, decide e atende. */
export function proximosStatus(atual: StatusSolicitacao, ctx: { dono: boolean; pode: (p: string) => boolean }): StatusSolicitacao[] {
  return FLUXO[atual].filter((s) => {
    if (s === "ENVIADA" || s === "RASCUNHO") return ctx.dono;
    return ctx.pode(P.materialAprovar);
  });
}

export function validarMudancaSolicitacao(
  de: StatusSolicitacao,
  para: StatusSolicitacao,
  ctx: { dono: boolean; pode: (p: string) => boolean; itens: number; comentario?: string | null },
): string | null {
  if (!proximosStatus(de, ctx).includes(para)) return "Esta mudança não é permitida para o seu papel ou para a situação atual.";
  if (para === "ENVIADA" && ctx.itens === 0) return "Inclua pelo menos um item antes de enviar.";
  if (para === "RECUSADA" && !ctx.comentario?.trim()) return "Explique o motivo da recusa.";
  return null;
}

export const podeEditarItens = (status: StatusSolicitacao, dono: boolean) => status === "RASCUNHO" && dono;
