import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import { armazenamento } from "@/core/arquivos/armazenamento";
import { soDigitos } from "@/core/cnpj";
import { notificar } from "@/core/notificacoes";
import type { Prisma } from "@/generated/prisma/client";
import { ModoGlosa, StatusFiscalizacao, TipoInstrumentoCobranca, TipoRetencao } from "@/generated/prisma/enums";
import { lerDia } from "../datas";
import { centavosDeTexto, percentualEscalado, valorDaGlosa } from "./calculos";
import { lerXmlNota, type NotaExtraida } from "./parsers/xml";
import { conferirNota, type Divergencia } from "./validacoes";
import { LIMITE_PEQUENOS_CREDORES_2026 } from "./prazos";
import { ORDEM_STATUS, ROTULO_STATUS_FISC, mesCurto } from "./rotulos";
import type { AcessoContrato } from "./acesso";

type Tx = Prisma.TransactionClient;

async function evento(tx: Tx, fiscalizacaoId: string, tipo: string, descricao: string, usuarioId: string) {
  await tx.fiscalizacaoEvento.create({ data: { fiscalizacaoId, tipo, descricao, usuarioId } });
}

// --- Configuração ------------------------------------------------------------

export async function configuracao() {
  return (
    (await db.configuracaoFiscalizacao.findUnique({ where: { id: "geral" } })) ?? {
      id: "geral",
      limitePequenosCredores: LIMITE_PEQUENOS_CREDORES_2026,
      cnpjsTomador: [] as string[],
      iaLimiteMensal: null as number | null,
    }
  );
}

export const schemaConfiguracao = z.object({
  limitePequenosCredores: z.string().transform((v, ctx) => {
    const c = centavosDeTexto(v);
    if (c === null || c <= 0) ctx.addIssue({ code: "custom", message: "Informe o valor, como 65.492,11." });
    return c ?? 0;
  }),
  cnpjsTomador: z
    .string()
    .optional()
    .transform((v) => (v ?? "").split(/[\s,;]+/).map(soDigitos).filter((x) => x.length === 14)),
});

export async function salvarConfiguracao(d: z.infer<typeof schemaConfiguracao>, usuarioId: string) {
  await db.configuracaoFiscalizacao.upsert({
    where: { id: "geral" },
    create: { id: "geral", ...d, updatedById: usuarioId },
    update: { ...d, updatedById: usuarioId },
  });
  await auditar({ usuarioId, acao: "configurar", entidade: "contratos.configuracao", entidadeId: "geral", dados: d });
}

// --- Fiscalização do mês -------------------------------------------------------

export const schemaNovaFiscalizacao = z.object({
  contratoId: z.string().min(1),
  competencia: z.string().regex(/^\d{4}-\d{2}$/, "Escolha o mês de referência."),
});

export async function criarFiscalizacao(d: z.infer<typeof schemaNovaFiscalizacao>, usuarioId: string) {
  const c = await db.contrato.findUniqueOrThrow({ where: { id: d.contratoId } });
  const [a, m] = d.competencia.split("-").map(Number);
  if (new Date(Date.UTC(a!, m!, 0)) < c.vigenciaInicio || new Date(Date.UTC(a!, m! - 1, 1)) > c.vigenciaFim)
    throw new ErroValidacao({ competencia: "Este mês está fora da vigência do contrato." });
  const ja = await db.fiscalizacao.findUnique({ where: { contratoId_competencia: { contratoId: d.contratoId, competencia: d.competencia } } });
  if (ja) throw new ErroValidacao({ competencia: `Já existe a fiscalização de ${mesCurto(d.competencia)}.` });
  return db.$transaction(async (tx) => {
    const f = await tx.fiscalizacao.create({ data: { ...d, createdById: usuarioId } });
    await evento(tx, f.id, "criada", `Fiscalização de ${mesCurto(d.competencia)} aberta.`, usuarioId);
    await auditar({ usuarioId, acao: "criar", entidade: "contratos.fiscalizacao", entidadeId: f.id, dados: d }, tx);
    return f;
  });
}

export const schemaStatus = z.object({
  id: z.string().min(1),
  para: z.enum(StatusFiscalizacao),
  version: z.coerce.number().int(),
});

/**
 * Muda a etapa: um passo para a frente ou para trás.
 * Para avançar de Rascunho, todas as notas precisam estar conferidas.
 * Recebimento definitivo: só o gestor designado.
 */
export async function mudarStatus(d: z.infer<typeof schemaStatus>, acesso: AcessoContrato) {
  const f = await db.fiscalizacao.findUniqueOrThrow({
    where: { id: d.id },
    include: { notas: { select: { status: true } }, contrato: { select: { numero: true, responsaveis: { where: { ativo: true, funcao: "GESTOR" }, select: { servidor: { select: { usuario: { select: { id: true } } } } } } } } },
  });
  if (f.version !== d.version) throw new ErroValidacao({ para: "Outra pessoa mudou esta fiscalização agora. Recarregue a página e confira." });
  const de = ORDEM_STATUS.indexOf(f.status);
  const para = ORDEM_STATUS.indexOf(d.para);
  if (Math.abs(para - de) !== 1) throw new ErroValidacao({ para: "Só é possível avançar ou voltar uma etapa por vez." });
  if (para > de) {
    if (d.para === "NOTAS_CONFERIDAS") {
      if (!f.notas.length) throw new ErroValidacao({ para: "Registre pelo menos uma nota antes de avançar." });
      if (f.notas.some((n) => n.status !== "CONFIRMADA")) throw new ErroValidacao({ para: "Confira todas as notas antes de avançar." });
    }
    if (d.para === "DEFINITIVO_ASSINADO" && !acesso.definitivo)
      throw new ErroValidacao({ para: "O recebimento definitivo é feito pelo gestor designado no contrato." });
  } else if (f.status === "DEFINITIVO_ASSINADO" && !acesso.definitivo && !acesso.geral) {
    throw new ErroValidacao({ para: "Só o gestor do contrato pode desfazer o recebimento definitivo." });
  }
  const usuarioId = acesso.usuario.id;
  const r = await db.$transaction(async (tx) => {
    const atual = await tx.fiscalizacao.update({ where: { id: f.id, version: d.version }, data: { status: d.para, version: { increment: 1 } } });
    await evento(tx, f.id, "status", `${para > de ? "Avançou" : "Voltou"} para “${ROTULO_STATUS_FISC[d.para]}”.`, usuarioId);
    await auditar({ usuarioId, acao: "status", entidade: "contratos.fiscalizacao", entidadeId: f.id, dados: { de: f.status, para: d.para } }, tx);
    return atual;
  });
  // Aviso ao gestor quando o provisório é assinado
  if (d.para === "PROVISORIO_ASSINADO") {
    const gestores = f.contrato.responsaveis.map((x) => x.servidor.usuario?.id).filter((x): x is string => !!x && x !== usuarioId);
    await notificar(gestores, {
      titulo: `Contrato ${f.contrato.numero}: recebimento provisório de ${mesCurto(f.competencia)} assinado`,
      corpo: "Falta o recebimento definitivo.",
      link: `/painel/contratos/${f.contratoId}/fiscalizacao/${f.id}`,
    });
  }
  return r;
}

// --- Notas ---------------------------------------------------------------------

const MSG_FECHADA = "As notas deste mês já foram conferidas. Volte a fiscalização para “Rascunho” para mudar alguma coisa.";

/** Notas e glosas só mudam enquanto a fiscalização está em rascunho. */
async function exigirEmRascunho(fiscalizacaoId: string) {
  const f = await db.fiscalizacao.findUniqueOrThrow({ where: { id: fiscalizacaoId }, select: { status: true } });
  if (f.status !== "RASCUNHO") throw new ErroValidacao({ nota: MSG_FECHADA });
}

async function exigirNotaEmRascunho(notaId: string) {
  const n = await db.notaFiscal.findUniqueOrThrow({ where: { id: notaId }, select: { fiscalizacao: { select: { status: true } } } });
  if (n.fiscalizacao.status !== "RASCUNHO") throw new ErroValidacao({ nota: MSG_FECHADA });
}

const LIMITE_ARQUIVO = 4 * 1024 * 1024; // a Vercel limita o corpo da requisição a 4,5 MB
const MIMES_ARQUIVO = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

async function guardarArquivo(arquivo: File, notaEntidadeId: string, usuarioId: string, tx: Tx = db as unknown as Tx) {
  if (arquivo.size > LIMITE_ARQUIVO) throw new ErroValidacao({ arquivo: "O arquivo passa de 4 MB. Envie um PDF menor (por exemplo, só as páginas da nota)." });
  const ext = arquivo.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const chave = `contratos/notas/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const mime = arquivo.type || (ext === "xml" ? "application/xml" : "application/octet-stream");
  await armazenamento().gravar(chave, Buffer.from(await arquivo.arrayBuffer()), mime);
  return tx.anexo.create({
    data: { chave, nomeOriginal: arquivo.name.slice(0, 200), mime, tamanho: arquivo.size, entidade: "contratos.nota", entidadeId: notaEntidadeId, createdById: usuarioId },
  });
}

/** Envia o XML (e, se houver, o PDF) e cria a nota já preenchida, para conferência. */
export async function importarXml(fiscalizacaoId: string, xml: File, pdf: File | null, usuarioId: string) {
  await exigirEmRascunho(fiscalizacaoId);
  if (xml.size > 1024 * 1024) throw new ErroValidacao({ xml: "O XML passa de 1 MB. Confira se é o arquivo da nota." });
  let extraida: NotaExtraida;
  try {
    extraida = lerXmlNota(await xml.text());
  } catch (e) {
    throw new ErroValidacao({ xml: e instanceof Error ? e.message : "Não consegui ler o XML." });
  }
  if (pdf && pdf.size && !MIMES_ARQUIVO.includes(pdf.type)) throw new ErroValidacao({ arquivo: "Envie a nota em PDF ou imagem (JPG, PNG)." });
  const notaId = randomUUID();
  const anexoXml = await guardarArquivo(xml, notaId, usuarioId);
  const anexoPdf = pdf && pdf.size ? await guardarArquivo(pdf, notaId, usuarioId) : null;
  return db.$transaction(async (tx) => {
    const n = await tx.notaFiscal.create({
      data: {
        id: notaId,
        fiscalizacaoId,
        origem: "XML",
        xmlId: anexoXml.id,
        arquivoId: anexoPdf?.id ?? null,
        tipoInstrumento: extraida.tipoInstrumento,
        numero: extraida.numero,
        serie: extraida.serie,
        chave: extraida.chave,
        dataEmissao: lerDia(extraida.dataEmissao)!,
        cnpjEmitente: extraida.cnpjEmitente,
        cnpjTomador: extraida.cnpjTomador,
        competencia: extraida.competencia,
        valorBruto: extraida.valorBruto,
        dadosOrigem: extraida as unknown as Prisma.InputJsonValue,
        createdById: usuarioId,
        itens: { create: extraida.itens.map((i, ordem) => ({ ...i, ordem })) },
        retencoes: { create: extraida.retencoes },
      },
    });
    await evento(tx, fiscalizacaoId, "nota", `Nota nº ${n.numero} lida do XML.`, usuarioId);
    await auditar({ usuarioId, acao: "importar-xml", entidade: "contratos.nota", entidadeId: n.id, dados: { numero: n.numero } }, tx);
    return n;
  });
}

const decimal4 = (msg: string) =>
  z.string().transform((v, ctx) => {
    const t = v.trim().replace(/\./g, (m, i, s: string) => (s.includes(",") ? "" : m)).replace(",", ".");
    if (!/^\d+(\.\d{1,4})?$/.test(t)) ctx.addIssue({ code: "custom", message: msg });
    return t;
  });
const centavos = (msg: string, obrigatorio = true) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v?.trim()) {
        if (obrigatorio) ctx.addIssue({ code: "custom", message: msg });
        return 0;
      }
      const c = centavosDeTexto(v);
      if (c === null) ctx.addIssue({ code: "custom", message: msg });
      return c ?? 0;
    });
const data = (msg: string, obrigatorio = true) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) {
        if (obrigatorio) ctx.addIssue({ code: "custom", message: msg });
        return null;
      }
      const d = lerDia(v);
      if (!d) ctx.addIssue({ code: "custom", message: msg });
      return d;
    });
const opcional = z
  .string()
  .optional()
  .transform((v) => v?.trim() || null);

export const schemaItemNota = z.object({
  descricao: z.string().trim().min(1, "Descreva o item."),
  unidade: opcional,
  quantidade: decimal4("Quantidade inválida."),
  valorUnitario: decimal4("Valor unitário inválido."),
  valorTotal: centavos("Valor total inválido."),
  contratoItemId: opcional,
});

export const schemaNota = z.object({
  id: z.string().optional(),
  fiscalizacaoId: z.string().min(1),
  tipoInstrumento: z.enum(TipoInstrumentoCobranca, { message: "Escolha o tipo de documento." }),
  numero: z.string().trim().min(1, "Informe o número."),
  serie: opcional,
  chave: z
    .string()
    .optional()
    .transform((v) => (v ? soDigitos(v) : null) || null),
  dataEmissao: data("Informe a data de emissão."),
  dataRecebimento: data("Data inválida.", false),
  dataAteste: data("Data inválida.", false),
  cnpjEmitente: z.string().transform((v, ctx) => {
    const c = soDigitos(v);
    if (c.length !== 14) ctx.addIssue({ code: "custom", message: "Informe os 14 números do CNPJ." });
    return c;
  }),
  cnpjTomador: z
    .string()
    .optional()
    .transform((v) => (v ? soDigitos(v) : null) || null),
  competencia: z
    .string()
    .optional()
    .transform((v) => v || null)
    .refine((v) => !v || /^\d{4}-\d{2}$/.test(v), "Mês inválido."),
  valorBruto: centavos("Informe o valor bruto."),
  juros: centavos("Valor inválido.", false),
  multa: centavos("Valor inválido.", false),
  itens: z
    .string()
    .optional()
    .transform((v, ctx) => {
      try {
        return z.array(schemaItemNota).parse(JSON.parse(v || "[]"));
      } catch {
        ctx.addIssue({ code: "custom", message: "Confira os itens: descrição, quantidade e valores." });
        return [];
      }
    }),
  retencoes: z
    .string()
    .optional()
    .transform((v, ctx) => {
      try {
        return z
          .array(z.object({ tipo: z.enum(TipoRetencao), valor: centavos("Valor inválido.") }))
          .parse(JSON.parse(v || "[]"))
          .filter((r) => r.valor > 0);
      } catch {
        ctx.addIssue({ code: "custom", message: "Confira os valores das retenções." });
        return [];
      }
    }),
});

/** Grava a nota digitada ou corrigida. Toda edição volta a nota para "a conferir". */
export async function salvarNota(d: z.infer<typeof schemaNota>, arquivo: File | null, usuarioId: string) {
  await exigirEmRascunho(d.fiscalizacaoId);
  if (arquivo && arquivo.size && !MIMES_ARQUIVO.includes(arquivo.type)) throw new ErroValidacao({ arquivo: "Envie a nota em PDF ou imagem (JPG, PNG)." });
  const id = d.id ?? randomUUID();
  const anexo = arquivo && arquivo.size ? await guardarArquivo(arquivo, id, usuarioId) : null;
  const { itens, retencoes, ...campos } = d;
  return db.$transaction(async (tx) => {
    const dados = { ...campos, dataEmissao: campos.dataEmissao!, status: "RASCUNHO" as const, confirmadaEm: null, confirmadaPorId: null };
    let nota;
    if (d.id) {
      const antes = await tx.notaFiscal.findUniqueOrThrow({ where: { id: d.id }, include: { itens: { select: { id: true } } } });
      // Itens refeitos: as glosas de item caem (as da nota inteira ficam)
      await tx.glosa.deleteMany({ where: { notaId: d.id, itemId: { not: null } } });
      await tx.itemNotaFiscal.deleteMany({ where: { notaId: d.id } });
      await tx.retencaoNota.deleteMany({ where: { notaId: d.id } });
      nota = await tx.notaFiscal.update({
        where: { id: d.id },
        data: {
          ...dados,
          ...(anexo ? { arquivoId: anexo.id } : {}),
          origem: antes.origem,
          itens: { create: itens.map((i, ordem) => ({ ...i, ordem })) },
          retencoes: { create: retencoes },
        },
      });
      await recalcularGlosas(tx, d.id);
    } else {
      nota = await tx.notaFiscal.create({
        data: {
          ...dados,
          id,
          origem: "MANUAL",
          arquivoId: anexo?.id ?? null,
          createdById: usuarioId,
          itens: { create: itens.map((i, ordem) => ({ ...i, ordem })) },
          retencoes: { create: retencoes },
        },
      });
      await evento(tx, d.fiscalizacaoId, "nota", `Nota nº ${nota.numero} digitada.`, usuarioId);
    }
    await auditar({ usuarioId, acao: d.id ? "editar" : "criar", entidade: "contratos.nota", entidadeId: nota.id, dados: { numero: nota.numero, valorBruto: nota.valorBruto } }, tx);
    return nota;
  });
}

/** Conferências da nota contra o contrato (CNPJ, soma, competência, duplicidade). */
export async function divergenciasDaNota(notaId: string): Promise<Divergencia[]> {
  const n = await db.notaFiscal.findUniqueOrThrow({
    where: { id: notaId },
    include: {
      itens: true,
      fiscalizacao: { include: { contrato: { include: { fornecedor: true, _count: { select: { itens: { where: { ativo: true } } } } } } } },
    },
  });
  const c = n.fiscalizacao.contrato;
  const cfg = await configuracao();
  const repetida = await db.notaFiscal.findFirst({
    where: { id: { not: n.id }, numero: n.numero, serie: n.serie, cnpjEmitente: n.cnpjEmitente },
    select: { fiscalizacao: { select: { contrato: { select: { numero: true } } } } },
  });
  return conferirNota(n, {
    cnpjFornecedor: c.fornecedor?.cnpj,
    cnpjsTomador: cfg.cnpjsTomador,
    vigenciaInicio: c.vigenciaInicio,
    vigenciaFim: c.vigenciaFim,
    competenciasFiscalizacao: [n.fiscalizacao.competencia, ...n.fiscalizacao.competenciasExtras],
    duplicada: repetida ? { numero: n.numero, contrato: repetida.fiscalizacao.contrato.numero } : null,
    contratoTemItens: c._count.itens > 0,
  });
}

export async function confirmarNota(notaId: string, usuarioId: string) {
  await exigirNotaEmRascunho(notaId);
  const erros = (await divergenciasDaNota(notaId)).filter((x) => x.nivel === "erro");
  if (erros.length) throw new ErroValidacao(Object.fromEntries(erros.map((e) => [e.campo, e.mensagem])));
  return db.$transaction(async (tx) => {
    const n = await tx.notaFiscal.update({ where: { id: notaId }, data: { status: "CONFIRMADA", confirmadaEm: new Date(), confirmadaPorId: usuarioId } });
    await evento(tx, n.fiscalizacaoId, "nota", `Nota nº ${n.numero} conferida.`, usuarioId);
    await auditar({ usuarioId, acao: "confirmar", entidade: "contratos.nota", entidadeId: n.id, dados: { numero: n.numero } }, tx);
    return n;
  });
}

export async function excluirNota(notaId: string, usuarioId: string) {
  await exigirNotaEmRascunho(notaId);
  const n = await db.notaFiscal.findUniqueOrThrow({ where: { id: notaId } });
  if (n.status === "CONFIRMADA") throw new ErroValidacao({ nota: "Nota conferida não pode ser excluída. Edite-a antes, se precisar." });
  return db.$transaction(async (tx) => {
    await tx.notaFiscal.delete({ where: { id: notaId } });
    await evento(tx, n.fiscalizacaoId, "nota", `Nota nº ${n.numero} excluída.`, usuarioId);
    await auditar({ usuarioId, acao: "excluir", entidade: "contratos.nota", entidadeId: n.id, dados: { numero: n.numero } }, tx);
    return n;
  });
}

export async function marcarLancada(notaId: string, data: Date, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const n = await tx.notaFiscal.update({ where: { id: notaId }, data: { lancadaContratosGov: data } });
    await evento(tx, n.fiscalizacaoId, "lancamento", `Nota nº ${n.numero} lançada no Contratos.gov.br.`, usuarioId);
    await auditar({ usuarioId, acao: "lancar", entidade: "contratos.nota", entidadeId: n.id, dados: { data } }, tx);
    return n;
  });
}

// --- Glosas ----------------------------------------------------------------------

export const schemaGlosa = z
  .object({
    notaId: z.string().min(1),
    itemId: opcional,
    modo: z.enum(ModoGlosa),
    valorInformado: z
      .string()
      .optional()
      .transform((v) => (v?.trim() ? centavosDeTexto(v) : null)),
    percentual: z
      .string()
      .optional()
      .transform((v) => v?.trim().replace("%", "").replace(",", ".") || null),
    motivo: z.string().trim().min(5, "Explique o motivo da glosa."),
    fundamento: opcional,
    chamadoIds: z
      .string()
      .optional()
      .transform((v) => (v ? v.split(",").filter(Boolean) : [])),
  })
  .superRefine((g, ctx) => {
    if (g.modo === "VALOR" && (g.valorInformado === null || g.valorInformado <= 0))
      ctx.addIssue({ code: "custom", path: ["valorInformado"], message: "Informe o valor da glosa, como 150,00." });
    if (g.modo === "PERCENTUAL") {
      try {
        if (!g.percentual || percentualEscalado(g.percentual) <= 0 || percentualEscalado(g.percentual) > 1_000_000) throw new Error();
      } catch {
        ctx.addIssue({ code: "custom", path: ["percentual"], message: "Informe o percentual, entre 0 e 100, como 3,5." });
      }
    }
  });

async function baseDaGlosa(tx: Tx, notaId: string, itemId: string | null) {
  if (itemId) return (await tx.itemNotaFiscal.findUniqueOrThrow({ where: { id: itemId } })).valorTotal;
  return (await tx.notaFiscal.findUniqueOrThrow({ where: { id: notaId } })).valorBruto;
}

async function recalcularGlosas(tx: Tx, notaId: string) {
  const glosas = await tx.glosa.findMany({ where: { notaId } });
  for (const g of glosas) {
    const base = await baseDaGlosa(tx, notaId, g.itemId);
    const valor = Math.min(valorDaGlosa({ modo: g.modo, valorInformado: g.valorInformado, percentual: g.percentual?.toString() }, Math.max(base, g.valorInformado ?? 0)), base);
    if (valor !== g.valor) await tx.glosa.update({ where: { id: g.id }, data: { valor } });
  }
}

export async function adicionarGlosa(d: z.infer<typeof schemaGlosa>, usuarioId: string) {
  await exigirNotaEmRascunho(d.notaId);
  return db.$transaction(async (tx) => {
    const nota = await tx.notaFiscal.findUniqueOrThrow({ where: { id: d.notaId }, include: { glosas: true } });
    const base = await baseDaGlosa(tx, d.notaId, d.itemId);
    let valor: number;
    try {
      valor = valorDaGlosa({ modo: d.modo, valorInformado: d.valorInformado, percentual: d.percentual }, base);
    } catch (e) {
      throw new ErroValidacao({ [d.modo === "VALOR" ? "valorInformado" : "percentual"]: e instanceof Error ? e.message : "Glosa inválida." });
    }
    const total = nota.glosas.reduce((s, g) => s + g.valor, 0) + valor;
    if (total > nota.valorBruto + nota.juros + nota.multa) throw new ErroValidacao({ valorInformado: "A soma das glosas passa do valor da nota." });
    const g = await tx.glosa.create({
      data: {
        notaId: d.notaId,
        itemId: d.itemId,
        modo: d.modo,
        valorInformado: d.modo === "VALOR" ? d.valorInformado : null,
        percentual: d.modo === "PERCENTUAL" ? d.percentual : null,
        valor,
        motivo: d.motivo,
        fundamento: d.fundamento,
        chamadoIds: d.chamadoIds,
        createdById: usuarioId,
      },
    });
    // Glosa muda o líquido: a nota volta para conferência
    await tx.notaFiscal.update({ where: { id: d.notaId }, data: { status: "RASCUNHO", confirmadaEm: null, confirmadaPorId: null } });
    await evento(tx, nota.fiscalizacaoId, "glosa", `Glosa registrada na nota nº ${nota.numero}.`, usuarioId);
    await auditar({ usuarioId, acao: "glosar", entidade: "contratos.glosa", entidadeId: g.id, dados: { notaId: d.notaId, modo: d.modo, valor } }, tx);
    return g;
  });
}

export async function removerGlosa(id: string, usuarioId: string) {
  const alvo = await db.glosa.findUniqueOrThrow({ where: { id }, select: { notaId: true } });
  await exigirNotaEmRascunho(alvo.notaId);
  return db.$transaction(async (tx) => {
    const g = await tx.glosa.delete({ where: { id }, include: { nota: true } });
    await tx.notaFiscal.update({ where: { id: g.notaId }, data: { status: "RASCUNHO", confirmadaEm: null, confirmadaPorId: null } });
    await evento(tx, g.nota.fiscalizacaoId, "glosa", `Glosa removida da nota nº ${g.nota.numero}.`, usuarioId);
    await auditar({ usuarioId, acao: "remover-glosa", entidade: "contratos.glosa", entidadeId: id, dados: { notaId: g.notaId } }, tx);
    return g;
  });
}
