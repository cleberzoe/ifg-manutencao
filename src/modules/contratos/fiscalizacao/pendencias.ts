import { db } from "@/core/db";
import type { FuncaoContrato, StatusFiscalizacao } from "@/generated/prisma/enums";
import { mesPorExtenso } from "./rotulos";

export interface Pendencia {
  grupo: "notas" | "lista" | "provisorio" | "definitivo" | "lancamento";
  titulo: string;
  contrato: string;
  href: string;
}

export const ROTULO_GRUPO: Record<Pendencia["grupo"], string> = {
  notas: "Notas a conferir",
  lista: "Listas de Verificação com itens sem resposta",
  provisorio: "Seu Termo de Recebimento Provisório",
  definitivo: "Termos de Recebimento Definitivo a fazer",
  lancamento: "Notas a lançar no Contratos.gov.br",
};

const ANTES_DO_PROVISORIO: StatusFiscalizacao[] = ["NOTAS_CONFERIDAS", "DOCUMENTOS_EM_REVISAO"];
const DEPOIS_DO_DEFINITIVO: StatusFiscalizacao[] = ["DEFINITIVO_ASSINADO", "LANCADO_CONTRATOSGOV"];

/**
 * O que está parado com a pessoa, nos contratos em que ela está designada (titular ou substituta).
 * Usado no painel e na página “Minhas pendências”.
 */
export async function pendenciasDoServidor(servidorId: string | null): Promise<Pendencia[]> {
  if (!servidorId) return [];
  const designacoes = await db.contratoResponsavel.findMany({
    where: { servidorId, ativo: true, contrato: { situacao: "VIGENTE" } },
    select: { contratoId: true, funcao: true },
  });
  if (!designacoes.length) return [];
  const funcoes = new Map<string, Set<FuncaoContrato>>();
  for (const d of designacoes) funcoes.set(d.contratoId, (funcoes.get(d.contratoId) ?? new Set()).add(d.funcao));
  const fiscalizacoes = await db.fiscalizacao.findMany({
    where: { contratoId: { in: [...funcoes.keys()] }, status: { not: "CONCLUIDA" } },
    orderBy: { competencia: "asc" },
    include: {
      contrato: { select: { numero: true } },
      notas: { select: { id: true, numero: true, status: true, lancadaContratosGov: true } },
      documentos: { select: { status: true, responsavelId: true, tipoDocumento: { select: { codigo: true } } } },
      verificacoes: { select: { obrigatorio: true, resposta: true } },
    },
  });
  const r: Pendencia[] = [];
  for (const f of fiscalizacoes) {
    const minhas = funcoes.get(f.contratoId)!;
    const fiscal = [...minhas].some((x) => x.startsWith("FISCAL_"));
    const base = `/painel/contratos/${f.contratoId}/fiscalizacao/${f.id}`;
    const mes = mesPorExtenso(f.competencia);
    const contrato = `Contrato ${f.contrato.numero}, ${mes}`;
    if (f.status === "RASCUNHO")
      for (const n of f.notas.filter((x) => x.status === "RASCUNHO")) r.push({ grupo: "notas", titulo: `Nota nº ${n.numero}`, contrato, href: `${base}/notas/${n.id}` });
    if (ANTES_DO_PROVISORIO.includes(f.status)) {
      const semResposta = f.verificacoes.filter((v) => v.obrigatorio && !v.resposta).length;
      if (fiscal && (semResposta || !f.verificacoes.length))
        r.push({ grupo: "lista", titulo: f.verificacoes.length ? `${semResposta} itens obrigatórios sem resposta` : "Lista ainda não respondida", contrato, href: `${base}/verificacao` });
      const meu = f.documentos.find((d) => d.tipoDocumento.codigo === "TRP" && d.responsavelId === servidorId);
      if (fiscal && meu?.status !== "APROVADO") r.push({ grupo: "provisorio", titulo: meu ? "Termo em revisão" : "Termo ainda não gerado", contrato, href: base });
    }
    if (f.status === "PROVISORIO_ASSINADO" && minhas.has("GESTOR")) r.push({ grupo: "definitivo", titulo: "Gerar e aprovar o definitivo", contrato, href: base });
    if (DEPOIS_DO_DEFINITIVO.includes(f.status) && (minhas.has("FISCAL_TECNICO") || minhas.has("GESTOR")))
      for (const n of f.notas.filter((x) => x.status === "CONFIRMADA" && !x.lancadaContratosGov))
        r.push({ grupo: "lancamento", titulo: `Nota nº ${n.numero}`, contrato, href: `${base}/notas/${n.id}/contratosgov` });
  }
  return r;
}
