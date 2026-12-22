import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { ErroValidacao } from "@/core/erros";
import { armazenamento } from "@/core/arquivos/armazenamento";
import type { Prisma } from "@/generated/prisma/client";
import { EscopoModelo, FuncaoContrato, TipoContrato } from "@/generated/prisma/enums";
import { formatarCentavos } from "../calculos";
import { ORDEM_STATUS, mesPorExtenso } from "../rotulos";
import type { AcessoContrato } from "../acesso";
import { CAMPOS_TEXTO, marcadoresDesconhecidos, montarDados } from "./campos";
import { ErroModelo, marcadoresDoDocx, paragrafosDoDocx, preencherDocx, substituirTrechos, textoDoDocx, type Troca } from "./docx";
import { proporMarcacao } from "../ia/marcacao";
import { sugerirTextosComIA } from "../ia/textos";

/** Tipos de documento do sistema (os códigos são usados nas regras). */
export const TIPOS_SISTEMA = [
  { codigo: "LISTA_VERIFICACAO", nome: "Lista de Verificação", descricao: "Conferência dos documentos do mês antes do recebimento." },
  { codigo: "TRP", nome: "Termo de Recebimento Provisório", descricao: "Um por fiscal, assinado por quem fiscalizou." },
  { codigo: "TRD", nome: "Termo de Recebimento Definitivo", descricao: "Do gestor do contrato, depois dos provisórios aprovados." },
  { codigo: "RELATORIO", nome: "Relatório de Fiscalização", descricao: "Relato da execução do mês." },
] as const;
export type CodigoTipoSistema = (typeof TIPOS_SISTEMA)[number]["codigo"];

const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const LIMITE_MODELO = 4 * 1024 * 1024;
const FUNCOES_FISCAL: FuncaoContrato[] = ["FISCAL_TECNICO", "FISCAL_ADMINISTRATIVO", "FISCAL_SETORIAL"];

type Tx = Prisma.TransactionClient;

export async function garantirTiposSistema(tx: Tx | typeof db = db) {
  const existentes = new Set((await tx.tipoDocumento.findMany({ where: { codigo: { in: TIPOS_SISTEMA.map((t) => t.codigo) } }, select: { codigo: true } })).map((t) => t.codigo));
  for (const t of TIPOS_SISTEMA) if (!existentes.has(t.codigo)) await tx.tipoDocumento.upsert({ where: { codigo: t.codigo }, create: { ...t, sistema: true }, update: {} });
}

async function gravarDocx(dados: Buffer, nome: string, entidade: string, entidadeId: string, usuarioId: string | null) {
  const chave = `contratos/documentos/${new Date().toISOString().slice(0, 7)}/${randomUUID()}.docx`;
  await armazenamento().gravar(chave, dados, MIME_DOCX);
  return db.anexo.create({ data: { chave, nomeOriginal: nome.slice(0, 200), mime: MIME_DOCX, tamanho: dados.length, entidade, entidadeId, createdById: usuarioId } });
}

export async function lerAnexo(anexoId: string): Promise<Buffer> {
  const a = await db.anexo.findUniqueOrThrow({ where: { id: anexoId } });
  const b = await armazenamento().ler(a.chave);
  if (!b) throw new ErroModelo("O arquivo do modelo não foi encontrado no armazenamento.");
  return b;
}

// --- Modelos -------------------------------------------------------------------

export const schemaModelo = z
  .object({
    tipoDocumentoId: z.string().min(1, "Escolha o tipo de documento."),
    nome: z.string().trim().min(3, "Dê um nome ao modelo."),
    escopo: z.enum(EscopoModelo),
    tipoContrato: z
      .string()
      .optional()
      .transform((v) => (v ? (v as TipoContrato) : null))
      .refine((v) => !v || Object.values(TipoContrato).includes(v), "Tipo inválido."),
    contratoId: z
      .string()
      .optional()
      .transform((v) => v || null),
  })
  .superRefine((d, ctx) => {
    if (d.escopo === "TIPO_CONTRATO" && !d.tipoContrato) ctx.addIssue({ code: "custom", path: ["tipoContrato"], message: "Escolha o tipo de contrato." });
    if (d.escopo === "CONTRATO" && !d.contratoId) ctx.addIssue({ code: "custom", path: ["contratoId"], message: "Escolha o contrato." });
  });

async function lerArquivoModelo(arquivo: File | null) {
  if (!arquivo || !arquivo.size) throw new ErroValidacao({ arquivo: "Escolha o arquivo .docx do modelo." });
  if (arquivo.size > LIMITE_MODELO) throw new ErroValidacao({ arquivo: "O modelo passa de 4 MB. Tire imagens grandes e envie de novo." });
  if (!/\.docx$/i.test(arquivo.name)) throw new ErroValidacao({ arquivo: "Envie o modelo em .docx (Word)." });
  const buf = Buffer.from(await arquivo.arrayBuffer());
  try {
    return { buf, marcadores: marcadoresDoDocx(buf) };
  } catch (e) {
    if (e instanceof ErroModelo) throw new ErroValidacao({ arquivo: e.message });
    throw e;
  }
}

/** Cria o modelo com a versão 1. Devolve os marcadores desconhecidos para avisar na tela. */
export async function criarModelo(d: z.infer<typeof schemaModelo>, arquivo: File | null, usuarioId: string) {
  const { buf, marcadores } = await lerArquivoModelo(arquivo);
  const modelo = await db.modeloDocumento.create({
    data: {
      tipoDocumentoId: d.tipoDocumentoId,
      nome: d.nome,
      escopo: d.escopo,
      tipoContrato: d.escopo === "TIPO_CONTRATO" ? d.tipoContrato : null,
      contratoId: d.escopo === "CONTRATO" ? d.contratoId : null,
      createdById: usuarioId,
    },
  });
  const anexo = await gravarDocx(buf, arquivo!.name, "contratos.modelo", modelo.id, usuarioId);
  await db.modeloVersao.create({ data: { modeloId: modelo.id, numero: 1, arquivoId: anexo.id, marcadores, createdById: usuarioId } });
  await auditar({ usuarioId, acao: "criar", entidade: "contratos.modelo", entidadeId: modelo.id, dados: { nome: d.nome } });
  return { modelo, desconhecidos: marcadoresDesconhecidos(marcadores), semMarcadores: marcadores.length === 0 };
}

export async function novaVersao(modeloId: string, arquivo: File | null, usuarioId: string, observacao?: string | null) {
  const { buf, marcadores } = await lerArquivoModelo(arquivo);
  const ultima = await db.modeloVersao.findFirst({ where: { modeloId }, orderBy: { numero: "desc" } });
  const anexo = await gravarDocx(buf, arquivo!.name, "contratos.modelo", modeloId, usuarioId);
  const v = await db.modeloVersao.create({
    data: { modeloId, numero: (ultima?.numero ?? 0) + 1, arquivoId: anexo.id, marcadores, observacao: observacao ?? null, createdById: usuarioId },
  });
  await auditar({ usuarioId, acao: "nova-versao", entidade: "contratos.modelo", entidadeId: modeloId, dados: { numero: v.numero } });
  return { versao: v, desconhecidos: marcadoresDesconhecidos(marcadores), semMarcadores: marcadores.length === 0 };
}

/**
 * Grava uma versão nova trocando os trechos confirmados pelo usuário por marcadores.
 * Os trechos originais ficam guardados para conferir que nenhum "vaze" para os documentos gerados.
 */
export async function aplicarMarcacao(versaoId: string, trocas: Troca[], usuarioId: string) {
  const base = await db.modeloVersao.findUniqueOrThrow({ where: { id: versaoId } });
  const validas = trocas.filter((t) => t.trecho.trim().length >= 2 && t.marcador);
  if (!validas.length) throw new ErroValidacao({ trocas: "Confirme pelo menos um trecho." });
  const { arquivo, contagem } = substituirTrechos(await lerAnexo(base.arquivoId), validas);
  const naoAchados = Object.entries(contagem)
    .filter(([, n]) => n === 0)
    .map(([t]) => t);
  if (naoAchados.length === validas.length) throw new ErroValidacao({ trocas: "Nenhum dos trechos foi encontrado no documento." });
  const marcadores = marcadoresDoDocx(arquivo);
  const ultima = await db.modeloVersao.findFirstOrThrow({ where: { modeloId: base.modeloId }, orderBy: { numero: "desc" } });
  const anexo = await gravarDocx(arquivo, `modelo-v${ultima.numero + 1}.docx`, "contratos.modelo", base.modeloId, usuarioId);
  const v = await db.modeloVersao.create({
    data: {
      modeloId: base.modeloId,
      numero: ultima.numero + 1,
      arquivoId: anexo.id,
      marcadores,
      trechosOriginais: [...new Set([...base.trechosOriginais, ...validas.filter((t) => contagem[t.trecho]).map((t) => t.trecho)])],
      observacao: `Marcadores aplicados sobre a versão ${base.numero}.`,
      createdById: usuarioId,
    },
  });
  await auditar({ usuarioId, acao: "marcar", entidade: "contratos.modelo", entidadeId: base.modeloId, dados: { versao: v.numero, trocas: validas.length } });
  return { versao: v, naoAchados };
}

export async function paragrafosDaVersao(versaoId: string) {
  const v = await db.modeloVersao.findUniqueOrThrow({ where: { id: versaoId } });
  return paragrafosDoDocx(await lerAnexo(v.arquivoId));
}

/** A IA propõe trechos → campos. Nada muda no modelo até a pessoa confirmar. */
export async function sugerirMarcacao(versaoId: string, usuarioId: string) {
  const v = await db.modeloVersao.findUniqueOrThrow({ where: { id: versaoId } });
  return proporMarcacao(await paragrafosDaVersao(versaoId), { usuarioId, entidadeId: v.modeloId });
}

export async function ativarModelo(modeloId: string, ativo: boolean, usuarioId: string) {
  await db.modeloDocumento.update({ where: { id: modeloId }, data: { ativo } });
  await auditar({ usuarioId, acao: ativo ? "ativar" : "desativar", entidade: "contratos.modelo", entidadeId: modeloId });
}

export const schemaTipoDocumento = z.object({
  nome: z.string().trim().min(3, "Dê um nome ao tipo."),
  descricao: z.string().trim().max(300).optional().transform((v) => v || null),
});

/** Tipos criados pela GEAD (além dos quatro do sistema). */
export async function criarTipoDocumento(d: z.infer<typeof schemaTipoDocumento>, usuarioId: string) {
  const base = d.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
  let codigo = base || "TIPO";
  for (let i = 2; await db.tipoDocumento.findUnique({ where: { codigo } }); i++) codigo = `${base}_${i}`;
  const t = await db.tipoDocumento.create({ data: { codigo, nome: d.nome, descricao: d.descricao, sistema: false, createdById: usuarioId } });
  await auditar({ usuarioId, acao: "criar", entidade: "contratos.tipo-documento", entidadeId: t.id, dados: { nome: d.nome } });
  return t;
}

/** Modelo que vale para o contrato: o do contrato, senão o do tipo, senão o geral. */
export async function modeloVigente(codigoTipo: string, contrato: { id: string; tipo: TipoContrato }) {
  const modelos = await db.modeloDocumento.findMany({
    where: {
      ativo: true,
      tipoDocumento: { codigo: codigoTipo, ativo: true },
      OR: [{ escopo: "CONTRATO", contratoId: contrato.id }, { escopo: "TIPO_CONTRATO", tipoContrato: contrato.tipo }, { escopo: "GERAL" }],
    },
    include: { versoes: { orderBy: { numero: "desc" }, take: 1 }, tipoDocumento: true },
    orderBy: { updatedAt: "desc" },
  });
  const peso = { CONTRATO: 0, TIPO_CONTRATO: 1, GERAL: 2 } as const;
  return modelos.filter((m) => m.versoes.length).sort((a, b) => peso[a.escopo] - peso[b.escopo])[0] ?? null;
}

// --- Documentos ------------------------------------------------------------------

export interface Verificacao {
  nivel: "erro" | "alerta";
  mensagem: string;
}

/** Conferências antes de liberar o documento. */
export async function conferirDocumento(
  texto: string,
  ctx: { faltando: string[]; marcadores: string[]; trechosOriginais: string[]; valores: Record<string, unknown>; contratoNumero: string; competencia: string; liquido: number },
): Promise<Verificacao[]> {
  const r: Verificacao[] = [];
  const faltando = ctx.faltando.filter((m) => !CAMPOS_TEXTO.includes(m));
  if (faltando.length) r.push({ nivel: "erro", mensagem: `Marcadores sem valor: ${faltando.join(", ")}. Complete o cadastro (contrato, equipe, notas) ou ajuste o modelo.` });
  const textosVazios = ctx.faltando.filter((m) => CAMPOS_TEXTO.includes(m));
  if (textosVazios.length) r.push({ nivel: "alerta", mensagem: `Textos ainda em branco: ${textosVazios.join(", ")}. Escreva-os na revisão.` });
  if (texto.includes("{{")) r.push({ nivel: "erro", mensagem: "Ainda há marcadores no texto. Confira o modelo." });
  if (ctx.marcadores.includes("valor_liquido") && !texto.includes(`R$ ${formatarCentavos(ctx.liquido)}`))
    r.push({ nivel: "erro", mensagem: `O valor líquido das notas (R$ ${formatarCentavos(ctx.liquido)}) não aparece no documento.` });
  if (ctx.marcadores.includes("mes_referencia") && !texto.includes(mesPorExtenso(ctx.competencia)))
    r.push({ nivel: "erro", mensagem: `O mês de referência (${mesPorExtenso(ctx.competencia)}) não aparece no documento.` });
  // Valores "herdados" do documento que deu origem ao modelo
  const atuais = new Set(Object.values(ctx.valores).filter((v): v is string => typeof v === "string"));
  const herdados = ctx.trechosOriginais.filter((t) => !atuais.has(t) && texto.includes(t));
  if (herdados.length) r.push({ nivel: "erro", mensagem: `O documento ainda tem textos do modelo original: ${herdados.slice(0, 5).join("; ")}.` });
  // Número de outro contrato no texto
  const outros = await db.contrato.findMany({ where: { numero: { not: ctx.contratoNumero } }, select: { numero: true } });
  const citados = outros.map((c) => c.numero).filter((n) => new RegExp(`(^|[^\\d/])${n.replace(/[/.]/g, "\\$&")}($|[^\\d/])`).test(texto));
  if (citados.length) r.push({ nivel: "alerta", mensagem: `O texto cita o número de outro contrato: ${citados.join(", ")}. Confira.` });
  return r;
}

/** Quem pode gerar e aprovar cada tipo. */
async function regras(codigo: string, fiscalizacaoId: string, acesso: AcessoContrato) {
  const f = await db.fiscalizacao.findUniqueOrThrow({ where: { id: fiscalizacaoId }, include: { contrato: true, documentos: { include: { tipoDocumento: true } } } });
  if (ORDEM_STATUS.indexOf(f.status) < ORDEM_STATUS.indexOf("NOTAS_CONFERIDAS"))
    throw new ErroValidacao({ documento: "Confira as notas e avance a fiscalização para “Notas conferidas” antes de gerar os documentos." });
  if (ORDEM_STATUS.indexOf(f.status) >= ORDEM_STATUS.indexOf("DEFINITIVO_ASSINADO"))
    throw new ErroValidacao({ documento: "O recebimento definitivo já foi registrado. Volte a etapa da fiscalização para gerar documentos de novo." });
  if (codigo === "TRP" && ORDEM_STATUS.indexOf(f.status) >= ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO"))
    throw new ErroValidacao({ documento: "O recebimento provisório já foi registrado. Volte a etapa da fiscalização para gerar o termo de novo." });
  const servidorId = acesso.usuario.servidorId;
  let responsavelId: string | null = null;
  let funcao: FuncaoContrato | null = null;
  if (codigo === "TRP") {
    funcao = acesso.funcoes.find((x) => FUNCOES_FISCAL.includes(x)) ?? null;
    if (!servidorId || !funcao) throw new ErroValidacao({ documento: "O Termo de Recebimento Provisório é de cada fiscal: só quem está designado como fiscal neste contrato pode gerar o seu." });
    responsavelId = servidorId;
  } else if (codigo === "TRD") {
    if (!acesso.definitivo || !servidorId) throw new ErroValidacao({ documento: "O Termo de Recebimento Definitivo é gerado pelo gestor designado no contrato." });
    if (ORDEM_STATUS.indexOf(f.status) < ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO"))
      throw new ErroValidacao({ documento: "Registre o recebimento provisório (etapa “Recebimento provisório assinado”) antes de gerar o definitivo." });
    const trps = f.documentos.filter((d) => d.tipoDocumento.codigo === "TRP");
    if (!trps.some((d) => d.status === "APROVADO") || trps.some((d) => d.status !== "APROVADO"))
      throw new ErroValidacao({ documento: "O definitivo só pode ser gerado depois que os Termos de Recebimento Provisório estiverem aprovados." });
    responsavelId = servidorId;
    funcao = "GESTOR";
  } else if (servidorId && acesso.funcoes.length) {
    responsavelId = servidorId;
    funcao = acesso.funcoes.find((x) => FUNCOES_FISCAL.includes(x)) ?? acesso.funcoes[0]!;
  }
  return { f, responsavelId, funcao };
}

/**
 * Gera (ou refaz) o documento: preenchimento só pelo código, com os dados do contrato,
 * das notas conferidas e das glosas. Textos livres vêm do que o fiscal escreveu.
 */
export async function gerarDocumento(fiscalizacaoId: string, codigo: string, acesso: AcessoContrato, textos?: Record<string, string>, textosIA?: string[]) {
  const { f, responsavelId, funcao } = await regras(codigo, fiscalizacaoId, acesso);
  const modelo = await modeloVigente(codigo, f.contrato);
  if (!modelo) throw new ErroValidacao({ documento: "Não há modelo cadastrado para este documento. Peça à gestão de contratos para enviar um em Modelos de documentos." });
  const versao = modelo.versoes[0]!;
  // Termo provisório: um por fiscal. Os demais: um por mês (quem gera de novo passa a responder por ele).
  const existente = await db.documentoGerado.findFirst({
    where: { fiscalizacaoId, tipoDocumentoId: modelo.tipoDocumentoId, ...(codigo === "TRP" ? { responsavelId } : {}) },
  });
  if (existente?.status === "APROVADO") throw new ErroValidacao({ documento: "Este documento já foi aprovado. Reabra-o para gerar de novo." });
  const anteriores = lerTextos(existente?.textos);
  const textosFinais: Record<string, string> = { ...anteriores.textos, ...(textos ?? {}) };
  // Marca de "sugerido pela IA": some quando o texto é editado
  const ia = textosIA ?? anteriores.ia.filter((k) => textosFinais[k] === anteriores.textos[k]);
  const { _conferencia, ...valores } = await montarDados(fiscalizacaoId, { responsavelId, funcao, textos: textosFinais });
  let preenchido: { arquivo: Buffer; faltando: string[] };
  try {
    preenchido = preencherDocx(await lerAnexo(versao.arquivoId), valores);
  } catch (e) {
    if (e instanceof ErroModelo) throw new ErroValidacao({ documento: e.message });
    throw e;
  }
  const verificacoes = await conferirDocumento(textoDoDocx(preenchido.arquivo), {
    faltando: preenchido.faltando,
    marcadores: versao.marcadores,
    trechosOriginais: versao.trechosOriginais,
    valores,
    contratoNumero: f.contrato.numero,
    competencia: f.competencia,
    liquido: _conferencia.liquidoCentavos,
  });
  if (codigo === "LISTA_VERIFICACAO") {
    const r = await db.respostaVerificacao.findMany({ where: { fiscalizacaoId }, select: { obrigatorio: true, resposta: true } });
    const pendentes = r.filter((x) => x.obrigatorio && !x.resposta).length;
    if (!r.length) verificacoes.push({ nivel: "erro", mensagem: "Responda a Lista de Verificação do mês antes de aprovar (botão “Responder a Lista de Verificação” na fiscalização)." });
    else if (pendentes) verificacoes.push({ nivel: "erro", mensagem: `${pendentes} ${pendentes === 1 ? "item obrigatório está" : "itens obrigatórios estão"} sem a resposta do fiscal.` });
  }
  const id = existente?.id ?? randomUUID();
  const nome = `${modelo.tipoDocumento.nome} – contrato ${f.contrato.numero.replace("/", "-")} – ${f.competencia}.docx`;
  const anexo = await gravarDocx(preenchido.arquivo, nome, "contratos.documento", id, acesso.usuario.id);
  const dados = { modeloId: modelo.id, versao: versao.numero, valores } as unknown as Prisma.InputJsonValue;
  const doc = await db.$transaction(async (tx) => {
    const d = existente
      ? await tx.documentoGerado.update({
          where: { id: existente.id },
          data: { versaoId: versao.id, responsavelId, funcao, dados, textos: { ...textosFinais, _ia: ia }, verificacoes: verificacoes as unknown as Prisma.InputJsonValue, arquivoId: anexo.id, version: { increment: 1 } },
        })
      : await tx.documentoGerado.create({
          data: {
            id,
            fiscalizacaoId,
            tipoDocumentoId: modelo.tipoDocumentoId,
            versaoId: versao.id,
            responsavelId,
            funcao,
            dados,
            textos: { ...textosFinais, _ia: ia },
            verificacoes: verificacoes as unknown as Prisma.InputJsonValue,
            arquivoId: anexo.id,
            createdById: acesso.usuario.id,
          },
        });
    await tx.fiscalizacaoEvento.create({
      data: { fiscalizacaoId, tipo: "documento", descricao: `${existente ? "Gerado de novo" : "Gerado"}: ${modelo.tipoDocumento.nome}.`, usuarioId: acesso.usuario.id },
    });
    await auditar({ usuarioId: acesso.usuario.id, acao: "gerar", entidade: "contratos.documento", entidadeId: d.id, dados: { tipo: codigo, versao: versao.numero } }, tx);
    return d;
  });
  return doc;
}

/** Textos livres guardados no documento e quais deles vieram da IA sem edição. */
export function lerTextos(j: unknown): { textos: Record<string, string>; ia: string[] } {
  const o = (j && typeof j === "object" ? j : {}) as Record<string, unknown>;
  const textos = Object.fromEntries(CAMPOS_TEXTO.map((k) => [k, typeof o[k] === "string" ? (o[k] as string) : ""]));
  const ia = Array.isArray(o._ia) ? o._ia.filter((k): k is string => typeof k === "string" && CAMPOS_TEXTO.includes(k)) : [];
  return { textos, ia };
}

/** Quem aprova: o próprio fiscal (TRP), o gestor designado (TRD) ou quem edita a fiscalização. */
export function podeAprovar(d: { responsavelId: string | null; tipoDocumento: { codigo: string } }, acesso: AcessoContrato) {
  if (d.tipoDocumento.codigo === "TRP") return !!acesso.usuario.servidorId && d.responsavelId === acesso.usuario.servidorId;
  if (d.tipoDocumento.codigo === "TRD") return acesso.definitivo;
  return acesso.editar;
}

export async function salvarTextos(documentoId: string, textos: Record<string, string>, acesso: AcessoContrato) {
  const d = await db.documentoGerado.findUniqueOrThrow({ where: { id: documentoId }, include: { tipoDocumento: true } });
  if (!podeAprovar(d, acesso)) throw new ErroValidacao({ documento: "Só quem responde pelo documento pode editá-lo." });
  if (d.status === "APROVADO") throw new ErroValidacao({ documento: "Reabra o documento para editar os textos." });
  const limpos = Object.fromEntries(CAMPOS_TEXTO.map((k) => [k, (textos[k] ?? "").trim().slice(0, 5000)]));
  return gerarDocumento(d.fiscalizacaoId, d.tipoDocumento.codigo, acesso, limpos);
}

/**
 * A IA sugere os textos livres a partir dos dados já calculados (sem CPF, SIAPE ou arquivos).
 * Valores que não estejam nos dados derrubam o texto: nada calculado vem da IA.
 */
export async function sugerirTextos(documentoId: string, acesso: AcessoContrato) {
  const d = await db.documentoGerado.findUniqueOrThrow({ where: { id: documentoId }, include: { tipoDocumento: true } });
  if (!podeAprovar(d, acesso)) throw new ErroValidacao({ documento: "Só quem responde pelo documento pode editá-lo." });
  if (d.status === "APROVADO") throw new ErroValidacao({ documento: "Reabra o documento para editar os textos." });
  const v = (await montarDados(d.fiscalizacaoId)) as Record<string, unknown> & Awaited<ReturnType<typeof montarDados>>;
  const r = await sugerirTextosComIA(
    {
      documento: d.tipoDocumento.nome,
      contrato: v.contrato_numero,
      objeto: v.contrato_objeto,
      empresa: v.empresa_razao_social,
      mes: v.mes_referencia,
      notas: v.notas.map((n) => ({ numero: n.numero, valor_bruto: n.valor_bruto, valor_glosa: n.valor_glosa, valor_liquido: n.valor_liquido })),
      glosas: v.glosas,
      valor_liquido: v.valor_liquido,
    },
    { usuarioId: acesso.usuario.id, entidadeId: documentoId },
  );
  const atuais = lerTextos(d.textos);
  // Só preenche o que está em branco: o que o fiscal escreveu não é trocado
  const novos = Object.fromEntries(Object.entries(r.textos).filter(([k]) => !atuais.textos[k]?.trim()));
  if (Object.keys(novos).length) await gerarDocumento(d.fiscalizacaoId, d.tipoDocumento.codigo, acesso, novos, [...atuais.ia, ...Object.keys(novos)]);
  return { preenchidos: Object.keys(novos), descartados: r.descartados };
}

export async function aprovarDocumento(documentoId: string, acesso: AcessoContrato, aprovar: boolean) {
  const d = await db.documentoGerado.findUniqueOrThrow({ where: { id: documentoId }, include: { tipoDocumento: true, fiscalizacao: true } });
  if (!podeAprovar(d, acesso)) throw new ErroValidacao({ documento: "Só quem responde pelo documento pode aprová-lo ou reabri-lo." });
  if (aprovar && (d.verificacoes as unknown as Verificacao[]).some((v) => v.nivel === "erro"))
    throw new ErroValidacao({ documento: "Corrija os pontos marcados como erro antes de aprovar." });
  if (!aprovar && d.tipoDocumento.codigo === "TRP" && ORDEM_STATUS.indexOf(d.fiscalizacao.status) >= ORDEM_STATUS.indexOf("PROVISORIO_ASSINADO"))
    throw new ErroValidacao({ documento: "O recebimento provisório já foi registrado. Volte a etapa da fiscalização antes de reabrir o termo." });
  const r = await db.documentoGerado.update({
    where: { id: documentoId },
    data: aprovar ? { status: "APROVADO", aprovadoPorId: acesso.usuario.id, aprovadoEm: new Date() } : { status: "RASCUNHO", aprovadoPorId: null, aprovadoEm: null },
  });
  await db.fiscalizacaoEvento.create({
    data: { fiscalizacaoId: d.fiscalizacaoId, tipo: "documento", descricao: `${aprovar ? "Aprovado" : "Reaberto"}: ${d.tipoDocumento.nome}.`, usuarioId: acesso.usuario.id },
  });
  await auditar({ usuarioId: acesso.usuario.id, acao: aprovar ? "aprovar" : "reabrir", entidade: "contratos.documento", entidadeId: documentoId });
  return r;
}

/** Regras de etapa que dependem dos documentos (usadas ao avançar a fiscalização). */
export async function pendenciasDocumentos(fiscalizacaoId: string, para: string): Promise<string | null> {
  const docs = await db.documentoGerado.findMany({ where: { fiscalizacaoId }, include: { tipoDocumento: true } });
  const trps = docs.filter((d) => d.tipoDocumento.codigo === "TRP");
  if (para === "PROVISORIO_ASSINADO") {
    if (!trps.length) return "Gere e aprove pelo menos um Termo de Recebimento Provisório antes de avançar.";
    if (trps.some((d) => d.status !== "APROVADO")) return "Há Termo de Recebimento Provisório ainda em revisão.";
  }
  if (para === "DEFINITIVO_ASSINADO" && !docs.some((d) => d.tipoDocumento.codigo === "TRD" && d.status === "APROVADO"))
    return "Gere e aprove o Termo de Recebimento Definitivo antes de avançar.";
  return null;
}

// --- Itens da Lista de Verificação (no modelo) --------------------------------

export interface ItemListaEntrada {
  pergunta: string;
  documento: string | null;
  obrigatorio: boolean;
}

/** Troca os itens do modelo. Listas de meses já abertos não mudam (são cópias). */
export async function salvarItensVerificacao(modeloId: string, itens: ItemListaEntrada[], usuarioId: string) {
  const m = await db.modeloDocumento.findUniqueOrThrow({ where: { id: modeloId }, include: { tipoDocumento: true } });
  if (m.tipoDocumento.codigo !== "LISTA_VERIFICACAO") throw new ErroValidacao({ itens: "Só modelos de Lista de Verificação têm itens." });
  const limpos = itens.map((i) => ({ pergunta: i.pergunta.trim().slice(0, 500), documento: i.documento?.trim().slice(0, 200) || null, obrigatorio: i.obrigatorio })).filter((i) => i.pergunta);
  if (!limpos.length) throw new ErroValidacao({ itens: "Inclua pelo menos um item." });
  await db.$transaction([
    db.itemVerificacaoModelo.deleteMany({ where: { modeloId } }),
    db.itemVerificacaoModelo.createMany({ data: limpos.map((i, n) => ({ modeloId, ordem: n + 1, ...i, createdById: usuarioId })) }),
  ]);
  await auditar({ usuarioId, acao: "itens", entidade: "contratos.modelo", entidadeId: modeloId, dados: { itens: limpos.length } });
  return limpos.length;
}
