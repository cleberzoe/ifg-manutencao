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
import { pendenciasDocumentos } from "./documentos/servico";
import { ErroIA, iaDisponivel } from "./ia/cliente";
import { lerNotaComIA, type NotaLidaIA } from "./ia/extracao";
import { sugerirItemContrato, type ItemContratoSugestao } from "./sugestoes";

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
  iaLimiteMensal: z
    .string()
    .optional()
    .transform((v, ctx) => {
      const t = (v ?? "").replace(/[.\s]/g, "");
      if (!t) return null;
      if (!/^\d{1,10}$/.test(t)) ctx.addIssue({ code: "custom", message: "Informe só números, como 2.000.000." });
      return Number(t) || null;
    }),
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
    include: {
      notas: { select: { status: true } },
      contrato: { select: { numero: true, responsaveis: { where: { ativo: true }, select: { funcao: true, servidor: { select: { usuario: { select: { id: true } } } } } } } },
    },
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
    const pendencia = await pendenciasDocumentos(f.id, d.para);
    if (pendencia) throw new ErroValidacao({ para: pendencia });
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
  // Avisos a quem tem o próximo passo (só quando avança)
  if (para > de) {
    const quem = (filtro: (funcao: string) => boolean) =>
      [...new Set(f.contrato.responsaveis.filter((x) => filtro(x.funcao)).map((x) => x.servidor.usuario?.id))].filter((x): x is string => !!x && x !== usuarioId);
    const link = `/painel/contratos/${f.contratoId}/fiscalizacao/${f.id}`;
    const titulo = (t: string) => `Contrato ${f.contrato.numero}, ${mesCurto(f.competencia)}: ${t}`;
    if (d.para === "NOTAS_CONFERIDAS")
      await notificar(quem((x) => x.startsWith("FISCAL_")), { titulo: titulo("notas conferidas"), corpo: "Responda a Lista de Verificação e gere o seu Termo de Recebimento Provisório.", link });
    if (d.para === "PROVISORIO_ASSINADO")
      await notificar(quem((x) => x === "GESTOR"), { titulo: titulo("recebimento provisório assinado"), corpo: "Falta o recebimento definitivo.", link });
    if (d.para === "DEFINITIVO_ASSINADO")
      await notificar(quem((x) => x === "FISCAL_TECNICO"), { titulo: titulo("recebimento definitivo assinado"), corpo: "Lance o Instrumento de Cobrança no Contratos.gov.br.", link });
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

/** Sem envio direto ao Blob, o arquivo passa pela função: na Vercel o corpo é limitado a 4,5 MB. */
export const LIMITE_ARQUIVO_SERVIDOR = process.env.VERCEL ? 4 * 1024 * 1024 : 10 * 1024 * 1024;
/** Com envio direto do navegador ao Vercel Blob. */
export const LIMITE_ARQUIVO_DIRETO = 20 * 1024 * 1024;
export const MIMES_ARQUIVO = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const PREFIXO_NOTAS = "contratos/notas/";
export const PREFIXO_VERIFICACAO = "contratos/verificacao/";

/** O envio direto ao Blob só existe quando o sistema usa o Vercel Blob. */
export const envioDiretoDisponivel = () => !!process.env.BLOB_READ_WRITE_TOKEN;

const mb = (n: number) => `${Math.round(n / 1024 / 1024)} MB`;

async function guardarArquivo(arquivo: File, notaEntidadeId: string, usuarioId: string, tx: Tx = db as unknown as Tx, entidade = "contratos.nota") {
  if (arquivo.size > LIMITE_ARQUIVO_SERVIDOR)
    throw new ErroValidacao({ arquivo: `O arquivo passa de ${mb(LIMITE_ARQUIVO_SERVIDOR)}. Envie um PDF menor (por exemplo, só as páginas da nota).` });
  const ext = arquivo.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const chave = `${PREFIXO_NOTAS}${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${ext}`;
  const mime = arquivo.type || (ext === "xml" ? "application/xml" : "application/octet-stream");
  await armazenamento().gravar(chave, Buffer.from(await arquivo.arrayBuffer()), mime);
  return tx.anexo.create({
    data: { chave, nomeOriginal: arquivo.name.slice(0, 200), mime, tamanho: arquivo.size, entidade, entidadeId: notaEntidadeId, createdById: usuarioId },
  });
}

/** Arquivo que chegou pelo formulário ou que o navegador já gravou direto no Blob. */
export type ArquivoRecebido = { arquivo: File } | { chave: string; nome: string };

/** Registra um arquivo enviado direto ao Blob, conferindo pasta, tamanho e tipo no próprio Blob. */
async function registrarEnviado(chave: string, nome: string, entidade: string, entidadeId: string, usuarioId: string, prefixo = PREFIXO_NOTAS) {
  if (!envioDiretoDisponivel() || !chave.startsWith(prefixo) || chave.includes("..")) throw new ErroValidacao({ arquivo: "Arquivo inválido. Envie de novo." });
  if (await db.anexo.findUnique({ where: { chave } })) throw new ErroValidacao({ arquivo: "Este arquivo já foi usado. Envie de novo." });
  const { head } = await import("@vercel/blob");
  const info = await head(chave).catch(() => null);
  if (!info) throw new ErroValidacao({ arquivo: "O arquivo não chegou ao armazenamento. Envie de novo." });
  if (!MIMES_ARQUIVO.includes(info.contentType)) throw new ErroValidacao({ arquivo: "Envie a nota em PDF ou imagem (JPG, PNG)." });
  if (info.size > LIMITE_ARQUIVO_DIRETO) throw new ErroValidacao({ arquivo: `O arquivo passa de ${mb(LIMITE_ARQUIVO_DIRETO)}.` });
  return db.anexo.create({
    data: { chave, nomeOriginal: nome.slice(0, 200), mime: info.contentType, tamanho: info.size, entidade, entidadeId, createdById: usuarioId },
  });
}

export async function receberArquivo(r: ArquivoRecebido, entidade: string, entidadeId: string, usuarioId: string, prefixo = PREFIXO_NOTAS) {
  if ("chave" in r) return registrarEnviado(r.chave, r.nome, entidade, entidadeId, usuarioId, prefixo);
  if (!MIMES_ARQUIVO.includes(r.arquivo.type)) throw new ErroValidacao({ arquivo: "Envie a nota em PDF ou imagem (JPG, PNG)." });
  return guardarArquivo(r.arquivo, entidadeId, usuarioId, undefined, entidade);
}

/** Envia o XML (e, se houver, o PDF) e cria a nota já preenchida, para conferência. */
export async function importarXml(fiscalizacaoId: string, xml: File, pdf: ArquivoRecebido | null, usuarioId: string) {
  await exigirEmRascunho(fiscalizacaoId);
  if (xml.size > 1024 * 1024) throw new ErroValidacao({ xml: "O XML passa de 1 MB. Confira se é o arquivo da nota." });
  let extraida: NotaExtraida;
  try {
    extraida = lerXmlNota(await xml.text());
  } catch (e) {
    throw new ErroValidacao({ xml: e instanceof Error ? e.message : "Não consegui ler o XML." });
  }
  const notaId = randomUUID();
  const anexoPdf = pdf ? await receberArquivo(pdf, "contratos.nota", notaId, usuarioId) : null;
  const anexoXml = await guardarArquivo(xml, notaId, usuarioId);
  const itensContrato = await itensParaSugestao(fiscalizacaoId);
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
        itens: { create: extraida.itens.map((i, ordem) => ({ ...i, ordem, contratoItemId: sugerirItemContrato(i, itensContrato) })) },
        retencoes: { create: extraida.retencoes },
      },
    });
    await evento(tx, fiscalizacaoId, "nota", `Nota nº ${n.numero} lida do XML.`, usuarioId);
    await auditar({ usuarioId, acao: "importar-xml", entidade: "contratos.nota", entidadeId: n.id, dados: { numero: n.numero } }, tx);
    return n;
  });
}

async function itensParaSugestao(fiscalizacaoId: string): Promise<ItemContratoSugestao[]> {
  const f = await db.fiscalizacao.findUniqueOrThrow({
    where: { id: fiscalizacaoId },
    select: { contrato: { select: { itens: { where: { ativo: true }, select: { id: true, descricao: true, valorUnitario: true } } } } },
  });
  return f.contrato.itens.map((i) => ({ ...i, valorUnitario: i.valorUnitario.toString() }));
}

/** Foto grande é reduzida antes de ir para a IA (menos tokens, dentro do limite de imagem da API). */
export async function prepararParaIA(dados: Buffer, mime: string) {
  if (!mime.startsWith("image/")) return { dados, mime };
  const sharp = (await import("sharp")).default;
  const reduzida = await sharp(dados).rotate().resize(2000, 2000, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
  return { dados: reduzida, mime: "image/jpeg" };
}

export type ResultadoLeitura =
  | { tipo: "nota"; notaId: string }
  | { tipo: "manual"; anexoId: string; aviso: string | null };

/**
 * PDF ou foto da nota: guarda o arquivo e, se a IA estiver configurada, lê os campos e cria a nota
 * "a conferir". Sem IA (ou se a leitura falhar), devolve o arquivo para o fiscal digitar ao lado dele.
 */
export async function lerNotaPorArquivo(
  fiscalizacaoId: string,
  recebido: ArquivoRecebido,
  usuarioId: string,
  /** null: o usuário não tem permissão de usar a IA, e a nota vai direto para o modo manual. */
  ler: ((a: { dados: Buffer; mime: string }, ctx: { usuarioId: string; entidadeId?: string }) => Promise<NotaLidaIA>) | null = lerNotaComIA,
): Promise<ResultadoLeitura> {
  await exigirEmRascunho(fiscalizacaoId);
  const anexo = await receberArquivo(recebido, "contratos.fiscalizacao", fiscalizacaoId, usuarioId);
  if (!ler || (!iaDisponivel() && ler === lerNotaComIA)) return { tipo: "manual", anexoId: anexo.id, aviso: null };

  let lida: NotaLidaIA;
  try {
    const bruto = "arquivo" in recebido ? Buffer.from(await recebido.arquivo.arrayBuffer()) : await armazenamento().ler(anexo.chave);
    if (!bruto) throw new ErroIA("Não consegui abrir o arquivo enviado.");
    lida = await ler(await prepararParaIA(bruto, anexo.mime), { usuarioId, entidadeId: anexo.id });
  } catch (e) {
    if (e instanceof ErroIA) return { tipo: "manual", anexoId: anexo.id, aviso: e.message };
    throw e;
  }
  if (!lida.numero || !lida.dataEmissao)
    return { tipo: "manual", anexoId: anexo.id, aviso: "A IA não encontrou o número ou a data de emissão. Preencha os campos ao lado do documento." };

  const itensContrato = await itensParaSugestao(fiscalizacaoId);
  const fornecedor = await db.fiscalizacao.findUniqueOrThrow({ where: { id: fiscalizacaoId }, select: { contrato: { select: { fornecedor: { select: { cnpj: true } } } } } });
  const notaId = randomUUID();
  const tipo = lida.tipoInstrumento;
  const n = await db.$transaction(async (tx) => {
    await tx.anexo.update({ where: { id: anexo.id }, data: { entidade: "contratos.nota", entidadeId: notaId } });
    const nota = await tx.notaFiscal.create({
      data: {
        id: notaId,
        fiscalizacaoId,
        origem: "IA",
        arquivoId: anexo.id,
        tipoInstrumento: tipo,
        numero: lida.numero!,
        serie: lida.serie,
        chave: lida.chave,
        dataEmissao: lerDia(lida.dataEmissao)!,
        // Sem CNPJ legível: fica o da contratada, marcado como baixa confiança para o fiscal conferir
        cnpjEmitente: lida.cnpjEmitente ?? fornecedor.contrato.fornecedor?.cnpj ?? "",
        cnpjTomador: lida.cnpjTomador,
        competencia: lida.competencia,
        valorBruto: lida.valorBruto ?? lida.itens.reduce((s, i) => s + i.valorTotal, 0),
        dadosOrigem: { ...lida, confianca: { ...lida.confianca, ...(lida.cnpjEmitente ? {} : { cnpjEmitente: "baixa" }), ...(lida.valorBruto === null ? { valorBruto: "baixa" } : {}) } } as unknown as Prisma.InputJsonValue,
        createdById: usuarioId,
        itens: { create: lida.itens.map((i, ordem) => ({ ...i, ordem, contratoItemId: sugerirItemContrato(i, itensContrato) })) },
        retencoes: { create: lida.retencoes },
      },
    });
    await evento(tx, fiscalizacaoId, "nota", `Nota nº ${nota.numero} lida pela IA (a conferir).`, usuarioId);
    await auditar({ usuarioId, acao: "ler-ia", entidade: "contratos.nota", entidadeId: nota.id, dados: { numero: nota.numero } }, tx);
    return nota;
  });
  return { tipo: "nota", notaId: n.id };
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
  /** Arquivo já enviado (PDF ou foto lido antes de digitar a nota). */
  arquivoId: z.string().optional().transform((v) => v || null),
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
  let anexo = arquivo && arquivo.size ? await guardarArquivo(arquivo, id, usuarioId) : null;
  const { itens, retencoes, arquivoId, ...campos } = d;
  if (!anexo && arquivoId) {
    // Arquivo enviado antes de digitar: precisa ser desta fiscalização e ainda sem nota
    const a = await db.anexo.findUnique({ where: { id: arquivoId } });
    if (!a || a.entidade !== "contratos.fiscalizacao" || a.entidadeId !== d.fiscalizacaoId) throw new ErroValidacao({ arquivo: "Arquivo inválido. Envie de novo." });
    anexo = a;
  }
  return db.$transaction(async (tx) => {
    if (anexo && anexo.entidade !== "contratos.nota") await tx.anexo.update({ where: { id: anexo.id }, data: { entidade: "contratos.nota", entidadeId: id } });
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
