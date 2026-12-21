import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import type { PrismaClient } from "@/generated/prisma/client";
import { lerDia } from "../../datas";
import { centavosDeTexto, totaisDaNota } from "../calculos";
import { prazosPagamento } from "../prazos";
import { ROTULO_INSTRUMENTO, ROTULO_TIPO_LISTA, mesPorExtenso } from "../rotulos";
import { configuracao } from "../servico";
import { NOMES_ORIGENS, valorDoCampo, type ContextoGuia, type ValorGuia } from "./origens";
import { GUIA_PADRAO } from "./padrao";

export async function guiaVigente() {
  return db.guiaContratosGov.findFirst({ orderBy: { versao: "desc" }, include: { campos: { orderBy: [{ aba: "asc" }, { ordem: "asc" }] } } });
}

/** Seed: cria a versão 1 se ainda não houver guia. */
export async function seedGuia(cliente: PrismaClient) {
  if (await cliente.guiaContratosGov.count()) return;
  const { campos, conferidoEm, ...g } = GUIA_PADRAO;
  await cliente.guiaContratosGov.create({
    data: { ...g, versao: 1, conferidoEm: lerDia(conferidoEm)!, observacao: "Versão inicial.", campos: { create: campos.map((c, i) => ({ ...c, ordem: i + 1 })) } },
  });
}

/** Quantidade no formato do Contratos.gov.br: vírgula decimal, sem zeros sobrando. */
export function formatarQuantidade(d: { toString(): string }) {
  const [int, dec = ""] = d.toString().split(".");
  const casas = dec.replace(/0+$/, "");
  return casas ? `${int},${casas}` : int!;
}

/** Valor unitário: vírgula decimal, pelo menos 2 casas (até 4, como na nota). */
export function formatarUnitario(d: { toString(): string }) {
  const [int, dec = ""] = d.toString().split(".");
  return `${int},${dec.replace(/0+$/, "").padEnd(2, "0")}`;
}

export async function contextoDaNota(notaId: string): Promise<ContextoGuia> {
  const n = await db.notaFiscal.findUniqueOrThrow({
    where: { id: notaId },
    include: {
      itens: { orderBy: { ordem: "asc" }, include: { contratoItem: true } },
      glosas: true,
      retencoes: true,
      fiscalizacao: {
        include: {
          contrato: { include: { empenhos: { where: { ativo: true }, orderBy: { createdAt: "desc" } }, responsaveis: { where: { ativo: true, funcao: "GESTOR" }, include: { servidor: true } } } },
          documentos: { where: { tipoDocumento: { codigo: "TRD" }, status: "APROVADO" }, include: { responsavel: true } },
        },
      },
    },
  });
  const f = n.fiscalizacao;
  const c = f.contrato;
  const t = totaisDaNota(n);
  const arquivo = n.arquivoId ? await db.anexo.findUnique({ where: { id: n.arquivoId }, select: { nomeOriginal: true } }) : null;
  const cfg = await configuracao();
  const trd = f.documentos[0];
  const liquidacao = n.dataAteste ?? (trd?.aprovadoEm ? lerDia(trd.aprovadoEm.toISOString().slice(0, 10)) : null);
  const valorContratacao = c.valorGlobal ? centavosDeTexto(Number(c.valorGlobal.toString()).toFixed(2)) : null;
  const prazos = prazosPagamento({
    recebimento: n.dataRecebimento,
    liquidacao,
    valorContratacaoCentavos: valorContratacao ?? Number.MAX_SAFE_INTEGER,
    limitePequenosCredoresCentavos: cfg.limitePequenosCredores,
    prazoTermoReferenciaDias: c.prazoPagamentoDias,
  });
  const competencias = [n.competencia ?? f.competencia, ...f.competenciasExtras.filter((x) => x !== (n.competencia ?? f.competencia))];
  const faturado = t.bruto + t.juros + t.multa;
  return {
    tipoLista: c.tipoLista ? ROTULO_TIPO_LISTA[c.tipoLista] : null,
    instrumento: ROTULO_INSTRUMENTO[n.tipoInstrumento],
    numero: n.numero,
    serie: n.serie,
    chave: n.chave,
    ehNfe: n.tipoInstrumento === "NFE",
    emissao: n.dataEmissao,
    arquivoNome: arquivo?.nomeOriginal ?? null,
    itens: n.itens.map((i) => ({
      item: i.contratoItem ? `${i.contratoItem.numero} – ${i.contratoItem.descricao}` : "Escolha o item correspondente (não associado na nota)",
      descricao: i.descricao,
      quantidade: formatarQuantidade(i.quantidade),
      valorUnitario: formatarUnitario(i.valorUnitario),
    })),
    juros: t.juros,
    multa: t.multa,
    glosa: t.glosa,
    faturado,
    liquido: t.liquido,
    processoPagamento: f.processoPagamento,
    referencias: competencias.map((x, i) => ({ competencia: x, valor: competencias.length === 1 && i === 0 ? faturado : null })),
    empenhos: c.empenhos.map((e, i) => ({
      numero: e.numero,
      subelemento: e.subelemento,
      saldo: e.saldo ? centavosDeTexto(Number(e.saldo.toString()).toFixed(2)) : null,
      maisRecente: i === 0,
    })),
    retencoes: n.retencoes.map((r) => ({ tipo: r.tipo, valor: r.valor })),
    recebimento: n.dataRecebimento,
    liquidacao,
    limitePagamento: prazos.limitePagamento,
    limiteTermoReferencia: prazos.divergente ? prazos.limiteTermoReferencia : null,
    diasPrazo: prazos.dias,
    atestadoPor: trd?.responsavel?.nome ?? c.responsaveis.find((r) => !r.substituto)?.servidor.nome ?? null,
    glosasTexto: n.glosas.map((g) => g.motivo).join("; ") || null,
    mes: mesPorExtenso(competencias[0]!),
  };
}

export interface CampoPreenchido {
  rotulo: string;
  ajuda: string | null;
  valor: ValorGuia;
}

/** Guia vigente com os valores da nota, aba por aba. */
export async function guiaDaNota(notaId: string) {
  const [g, ctx] = await Promise.all([guiaVigente(), contextoDaNota(notaId)]);
  if (!g) return null;
  const abas = g.abas.map((nome, i) => ({
    numero: i + 1,
    nome,
    campos: g.campos.filter((c) => c.aba === i + 1).map((c): CampoPreenchido => ({ rotulo: c.rotulo, ajuda: c.ajuda, valor: valorDoCampo(c.origem, ctx) })),
  }));
  return { guia: g, abas };
}

/** Resumo em texto para conferência (“Copiar tudo”). */
export function resumoEmTexto(abas: { numero: number; nome: string; campos: CampoPreenchido[] }[]) {
  return abas
    .map((a) => {
      const linhas = a.campos.flatMap((c) => {
        if (c.valor.linhas?.length) return [`${c.rotulo}:`, ...c.valor.linhas.map((l) => `  ${l.rotulo}: ${l.valor}`)];
        return c.valor.valor !== null ? [`${c.rotulo}: ${c.valor.valor}`] : [];
      });
      return linhas.length ? `${a.numero}. ${a.nome}\n${linhas.join("\n")}` : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

// --- Edição pela GEAD ------------------------------------------------------------

const Campo = z.object({
  aba: z.coerce.number().int().min(1).max(12),
  rotulo: z.string().trim().min(1, "Dê um nome ao campo.").max(120),
  origem: z.string().refine((o) => NOMES_ORIGENS.includes(o), "Origem inválida."),
  ajuda: z
    .string()
    .trim()
    .max(500)
    .transform((v) => v || null),
});

export const schemaGuia = z.object({
  conferidoEm: z.string().refine((v) => !!lerDia(v), "Informe a data em que o guia foi conferido."),
  linkManual: z.string().trim().url("Informe o endereço do manual."),
  acesso: z.string().trim().min(10, "Descreva o caminho até o Instrumento de cobrança."),
  caminhoEmpenho: z.string().trim(),
  alertas: z.string().transform((v) => v.split("\n").map((x) => x.trim()).filter(Boolean)),
  abas: z.array(z.string().trim().min(1, "Dê nome a cada aba.")).min(1),
  campos: z.array(Campo).min(1, "Inclua pelo menos um campo."),
  observacao: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null),
});

/** Grava uma versão nova do guia (as anteriores ficam no histórico). */
export async function salvarGuia(d: z.infer<typeof schemaGuia>, usuarioId: string) {
  if (d.campos.some((c) => c.aba > d.abas.length)) throw new ErroValidacao({ campos: "Há campo numa aba que não existe." });
  const ultima = await db.guiaContratosGov.findFirst({ orderBy: { versao: "desc" }, select: { versao: true } });
  const g = await db.guiaContratosGov.create({
    data: {
      versao: (ultima?.versao ?? 0) + 1,
      conferidoEm: lerDia(d.conferidoEm)!,
      linkManual: d.linkManual,
      acesso: d.acesso,
      caminhoEmpenho: d.caminhoEmpenho,
      alertas: d.alertas,
      abas: d.abas,
      observacao: d.observacao,
      createdById: usuarioId,
      campos: { create: d.campos.map((c, i) => ({ ...c, ordem: i + 1 })) },
    },
  });
  await auditar({ usuarioId, acao: "nova-versao", entidade: "contratos.guia", entidadeId: g.id, dados: { versao: g.versao } });
  return g;
}
