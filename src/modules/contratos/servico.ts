import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import { FuncaoContrato, SituacaoContrato, SituacaoMarco, TipoContrato, TipoListaContratosGov, TipoMarco } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { hoje, lerDia, lerMoeda, lerPercentual } from "./datas";
import { marcosIniciais, proximaProrrogacao, proximaRevisao } from "./regras";

const texto = z
  .string()
  .optional()
  .transform((v) => v?.trim() || null);
const dia = (msg: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      const d = lerDia(v);
      if (!d) ctx.addIssue({ code: "custom", message: msg });
      return d as Date;
    });
const diaOpcional = (msg: string) =>
  z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      const d = lerDia(v);
      if (!d) ctx.addIssue({ code: "custom", message: msg });
      return d;
    });
const moeda = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v?.trim()) return null;
    const m = lerMoeda(v);
    if (!m) ctx.addIssue({ code: "custom", message: "Valor inválido. Use, por exemplo, 12.345,67." });
    return m;
  });

export const schemaContrato = z
  .object({
    id: z.string().optional(),
    numero: z.string().trim().min(3, "Informe o número, como 12/2025.").max(30),
    tipo: z.enum(TipoContrato, { message: "Escolha o tipo do contrato." }),
    objeto: z.string().trim().min(5, "Descreva o objeto do contrato."),
    fornecedorId: texto,
    processo: texto,
    valorGlobal: moeda,
    valorMensal: moeda,
    assinadoEm: diaOpcional("Data inválida."),
    vigenciaInicio: dia("Informe o início da vigência."),
    vigenciaFim: dia("Informe o fim da vigência."),
    prorrogavel: z
      .string()
      .optional()
      .transform((v) => v !== "nao"),
    vigenciaMaxima: diaOpcional("Data inválida."),
    dataBase: diaOpcional("Data inválida."),
    indiceReajuste: texto,
    situacao: z.enum(SituacaoContrato).default("VIGENTE"),
    tipoLista: z
      .string()
      .optional()
      .transform((v) => v || null)
      .pipe(z.enum(TipoListaContratosGov).nullable()),
    prazoPagamentoDias: z
      .string()
      .optional()
      .transform((v, ctx) => {
        if (!v?.trim()) return null;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 90) ctx.addIssue({ code: "custom", message: "Informe um número de dias entre 1 e 90." });
        return n;
      }),
    observacoes: texto,
    criarMarcos: z
      .string()
      .optional()
      .transform((v) => v === "sim"),
  })
  .superRefine((d, ctx) => {
    if (d.vigenciaInicio && d.vigenciaFim && d.vigenciaFim <= d.vigenciaInicio)
      ctx.addIssue({ code: "custom", path: ["vigenciaFim"], message: "O fim da vigência precisa ser depois do início." });
    if (d.vigenciaMaxima && d.vigenciaFim && d.vigenciaMaxima < d.vigenciaFim)
      ctx.addIssue({ code: "custom", path: ["vigenciaMaxima"], message: "O limite das prorrogações não pode ser antes do fim da vigência atual." });
  });

export type EntradaContrato = z.infer<typeof schemaContrato>;

export async function salvarContrato(d: EntradaContrato, usuarioId: string) {
  const repetido = await db.contrato.findUnique({ where: { numero: d.numero } });
  if (repetido && repetido.id !== d.id) throw new ErroValidacao({ numero: `Já existe um contrato com o número ${d.numero}.` });
  if (d.fornecedorId && !(await db.fornecedor.findUnique({ where: { id: d.fornecedorId } })))
    throw new ErroValidacao({ fornecedorId: "Fornecedor não encontrado." });
  const { id, criarMarcos, ...dados } = d;
  return db.$transaction(async (tx) => {
    const c = id ? await tx.contrato.update({ where: { id }, data: dados }) : await tx.contrato.create({ data: { ...dados, createdById: usuarioId } });
    if (!id && criarMarcos) {
      const sugestoes = marcosIniciais(c, hoje());
      if (sugestoes.length) await tx.contratoMarco.createMany({ data: sugestoes.map((m) => ({ ...m, contratoId: c.id, createdById: usuarioId })) });
    }
    await auditar({ usuarioId, acao: id ? "editar" : "criar", entidade: "contratos.contrato", entidadeId: c.id, dados: { numero: c.numero, situacao: c.situacao } }, tx);
    return c;
  });
}

// --- Equipe (gestores e fiscais) --------------------------------------------

export const schemaResponsavel = z.object({
  contratoId: z.string().min(1),
  servidorId: z.string().min(1, "Escolha o servidor."),
  funcao: z.enum(FuncaoContrato, { message: "Escolha a função." }),
  substituto: z
    .string()
    .optional()
    .transform((v) => v === "sim"),
  portaria: texto,
  desde: diaOpcional("Data inválida."),
});

export async function designarResponsavel(d: z.infer<typeof schemaResponsavel>, usuarioId: string) {
  const ja = await db.contratoResponsavel.findFirst({ where: { contratoId: d.contratoId, servidorId: d.servidorId, funcao: d.funcao, ativo: true } });
  if (ja) throw new ErroValidacao({ servidorId: "Este servidor já tem essa função no contrato." });
  const conta = await db.usuario.findUnique({ where: { servidorId: d.servidorId }, select: { id: true } });
  const papelFiscal = conta ? await db.papel.findUnique({ where: { codigo: "contratos:fiscal" } }) : null;
  return db.$transaction(async (tx) => {
    const r = await tx.contratoResponsavel.create({ data: { ...d, createdById: usuarioId } });
    // Quem é designado passa a ver os contratos (papel "Fiscal ou gestor de contrato")
    if (conta && papelFiscal) {
      await tx.permissaoModulo.upsert({
        where: { usuarioId_papelId: { usuarioId: conta.id, papelId: papelFiscal.id } },
        create: { usuarioId: conta.id, papelId: papelFiscal.id, modulo: "contratos", createdById: usuarioId },
        update: {},
      });
    }
    await auditar({ usuarioId, acao: "designar", entidade: "contratos.responsavel", entidadeId: r.id, dados: { contratoId: d.contratoId, funcao: d.funcao } }, tx);
    return r;
  });
}

export async function dispensarResponsavel(id: string, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const r = await tx.contratoResponsavel.update({ where: { id }, data: { ativo: false } });
    await auditar({ usuarioId, acao: "dispensar", entidade: "contratos.responsavel", entidadeId: id, dados: { contratoId: r.contratoId } }, tx);
    return r;
  });
}

// --- Marcos (prorrogações, repactuações…) ------------------------------------

export const schemaMarco = z.object({
  contratoId: z.string().min(1),
  tipo: z.enum(TipoMarco, { message: "Escolha o tipo." }),
  titulo: texto,
  dataPrevista: dia("Informe a data."),
  documento: texto,
  observacoes: texto,
});

export async function criarMarco(d: z.infer<typeof schemaMarco>, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const m = await tx.contratoMarco.create({ data: { ...d, createdById: usuarioId } });
    await auditar({ usuarioId, acao: "criar", entidade: "contratos.marco", entidadeId: m.id, dados: { contratoId: d.contratoId, tipo: d.tipo } }, tx);
    return m;
  });
}

export const schemaAndamentoMarco = z.object({
  id: z.string().min(1),
  situacao: z.enum(SituacaoMarco),
  novaVigenciaFim: diaOpcional("Data inválida."),
  percentual: z
    .string()
    .optional()
    .transform((v, ctx) => {
      if (!v?.trim()) return null;
      const p = lerPercentual(v);
      if (!p) ctx.addIssue({ code: "custom", message: "Percentual inválido. Use, por exemplo, 4,62." });
      return p;
    }),
  novoValorMensal: moeda,
  documento: texto,
  observacoes: texto,
});

/**
 * Atualiza a situação de um marco. Ao concluir:
 * - prorrogação com nova data: atualiza o fim da vigência e já cria a próxima prorrogação;
 * - repactuação ou reajuste: atualiza o valor mensal (se informado) e cria a do ano seguinte.
 */
export async function andamentoMarco(d: z.infer<typeof schemaAndamentoMarco>, usuarioId: string) {
  const m = await db.contratoMarco.findUnique({ where: { id: d.id }, include: { contrato: true } });
  if (!m) throw new ErroValidacao({ situacao: "Prazo não encontrado." });
  const concluindo = d.situacao === "CONCLUIDO" && m.situacao !== "CONCLUIDO";
  if (concluindo && m.tipo === "PRORROGACAO" && !d.novaVigenciaFim)
    throw new ErroValidacao({ novaVigenciaFim: "Informe até quando a vigência foi prorrogada." });
  if (d.novaVigenciaFim && d.novaVigenciaFim <= m.contrato.vigenciaFim)
    throw new ErroValidacao({ novaVigenciaFim: "A nova data precisa ser depois do fim atual da vigência." });

  return db.$transaction(async (tx) => {
    const atualizado = await tx.contratoMarco.update({
      where: { id: d.id },
      data: {
        situacao: d.situacao,
        novaVigenciaFim: d.novaVigenciaFim,
        percentual: d.percentual,
        novoValorMensal: d.novoValorMensal,
        documento: d.documento ?? m.documento,
        observacoes: d.observacoes ?? m.observacoes,
        concluidoEm: d.situacao === "CONCLUIDO" ? (m.concluidoEm ?? new Date()) : null,
      },
    });
    if (concluindo) {
      const c = m.contrato;
      const dadosContrato: Prisma.ContratoUpdateInput = {};
      if (m.tipo === "PRORROGACAO" && d.novaVigenciaFim) dadosContrato.vigenciaFim = d.novaVigenciaFim;
      if ((m.tipo === "REPACTUACAO" || m.tipo === "REAJUSTE") && d.novoValorMensal) dadosContrato.valorMensal = d.novoValorMensal;
      const novo = Object.keys(dadosContrato).length ? await tx.contrato.update({ where: { id: c.id }, data: dadosContrato }) : c;

      const seguinte =
        m.tipo === "PRORROGACAO" ? proximaProrrogacao(novo) : m.tipo === "REPACTUACAO" || m.tipo === "REAJUSTE" ? proximaRevisao(novo, m.dataPrevista) : null;
      if (seguinte) {
        const existe = await tx.contratoMarco.findFirst({
          where: { contratoId: c.id, tipo: seguinte.tipo, situacao: { in: ["PREVISTO", "EM_ANDAMENTO"] } },
        });
        if (!existe) await tx.contratoMarco.create({ data: { ...seguinte, contratoId: c.id, createdById: usuarioId } });
      }
    }
    await auditar({ usuarioId, acao: "andamento", entidade: "contratos.marco", entidadeId: m.id, dados: { situacao: d.situacao } }, tx);
    return atualizado;
  });
}

// --- Consultas ----------------------------------------------------------------

export const incluirResumo = {
  fornecedor: { select: { razaoSocial: true, nomeFantasia: true } },
  marcos: { where: { situacao: { in: ["PREVISTO", "EM_ANDAMENTO"] } }, orderBy: { dataPrevista: "asc" }, take: 1 },
  responsaveis: { where: { ativo: true }, select: { funcao: true, substituto: true, servidor: { select: { nome: true, usuario: { select: { id: true } } } } } },
} satisfies Prisma.ContratoInclude;

/** Contratos em que o usuário é gestor ou fiscal. */
export const ondeSouResponsavel = (usuarioId: string): Prisma.ContratoWhereInput => ({
  responsaveis: { some: { ativo: true, servidor: { usuario: { id: usuarioId } } } },
});

// --- Itens e empenhos ----------------------------------------------------------

const decimal = (msg: string) =>
  z.string().transform((v, ctx) => {
    let t = v.trim();
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    if (!/^\d+(\.\d{1,4})?$/.test(t)) ctx.addIssue({ code: "custom", message: msg });
    return t;
  });

export const schemaItemContrato = z.object({
  contratoId: z.string().min(1),
  numero: z.coerce.number({ message: "Informe o número do item." }).int().min(1, "Informe o número do item."),
  descricao: z.string().trim().min(3, "Descreva o item."),
  unidade: texto,
  quantidade: decimal("Quantidade inválida."),
  valorUnitario: decimal("Valor unitário inválido. Use, por exemplo, 1.234,56."),
});

export async function salvarItemContrato(d: z.infer<typeof schemaItemContrato>, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const i = await tx.contratoItem.create({ data: { ...d, createdById: usuarioId } });
    await auditar({ usuarioId, acao: "criar", entidade: "contratos.item", entidadeId: i.id, dados: { contratoId: d.contratoId, numero: d.numero } }, tx);
    return i;
  });
}

export const schemaEmpenho = z.object({
  contratoId: z.string().min(1),
  numero: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{4}NE\d{6}$/, "Use o formato 2026NE000123."),
  subelemento: texto,
  valor: moeda.refine((v) => v !== null, "Informe o valor do empenho."),
  saldo: moeda,
});

export async function salvarEmpenho(d: z.infer<typeof schemaEmpenho>, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const e = await tx.contratoEmpenho.create({ data: { ...d, valor: d.valor!, createdById: usuarioId } });
    await auditar({ usuarioId, acao: "criar", entidade: "contratos.empenho", entidadeId: e.id, dados: { contratoId: d.contratoId, numero: d.numero } }, tx);
    return e;
  });
}

export async function desativarItemOuEmpenho(tipo: "item" | "empenho", id: string, usuarioId: string) {
  return db.$transaction(async (tx) => {
    const r =
      tipo === "item"
        ? await tx.contratoItem.update({ where: { id }, data: { ativo: false } })
        : await tx.contratoEmpenho.update({ where: { id }, data: { ativo: false } });
    await auditar({ usuarioId, acao: "desativar", entidade: `contratos.${tipo}`, entidadeId: id, dados: {} }, tx);
    return r;
  });
}
