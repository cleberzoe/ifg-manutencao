"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { P } from "@/modules/contratos/permissoes";
import { exigirAcessoDocumento, exigirAcessoFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import { ErroIA } from "@/modules/contratos/fiscalizacao/ia/cliente";
import type { PropostaMarcacao } from "@/modules/contratos/fiscalizacao/ia/marcacao";
import { db } from "@/core/db";
import { anexarDocumento, conferirComIA, iniciarLista, removerDocumento, salvarRespostas, schemaRespostas } from "@/modules/contratos/fiscalizacao/documentos/verificacao";
import { salvarGuia, schemaGuia } from "@/modules/contratos/fiscalizacao/guia/servico";
import { NOMES_CAMPOS } from "@/modules/contratos/fiscalizacao/documentos/campos";
import {
  aplicarMarcacao,
  aprovarDocumento,
  ativarModelo,
  criarModelo,
  criarTipoDocumento,
  gerarDocumento,
  novaVersao,
  salvarItensVerificacao,
  salvarTextos,
  schemaModelo,
  schemaTipoDocumento,
  sugerirMarcacao,
  sugerirTextos,
} from "@/modules/contratos/fiscalizacao/documentos/servico";

const arquivo = (form: FormData, nome: string) => {
  const f = form.get(nome);
  return f instanceof File && f.size > 0 ? f : null;
};

async function tentar<T>(f: () => Promise<T>): Promise<{ ok: T } | { erro: EstadoForm }> {
  try {
    return { ok: await f() };
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: { erros: e.campos, erro: e.campos.documento ?? e.campos.trocas } };
    if (e instanceof ErroIA) return { erro: { erro: e.message } };
    throw e;
  }
}

const rotaModelo = (id: string) => `/painel/contratos/modelos/${id}`;

// --- Modelos (gestão de contratos) ------------------------------------------

export async function criarModeloAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const d = schemaModelo.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const r = await tentar(() => criarModelo(d.data, arquivo(form, "arquivo"), u.id));
  if ("erro" in r) return r.erro;
  revalidatePath("/painel/contratos", "layout");
  redirect(`${rotaModelo(r.ok.modelo.id)}?enviado=1`);
}

export async function novaVersaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const modeloId = String(form.get("modeloId") ?? "");
  const r = await tentar(() => novaVersao(modeloId, arquivo(form, "arquivo"), u.id, String(form.get("observacao") ?? "").trim() || null));
  if ("erro" in r) return r.erro;
  revalidatePath(rotaModelo(modeloId));
  return { ok: true, mensagem: `Versão ${r.ok.versao.numero} gravada.` };
}

export async function criarTipoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const d = schemaTipoDocumento.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  await criarTipoDocumento(d.data, u.id);
  revalidatePath("/painel/contratos/modelos");
  return { ok: true, mensagem: "Tipo de documento criado." };
}

export async function ativarModeloAcao(form: FormData) {
  const u = await exigirPermissao(P.modeloGerenciar);
  const id = String(form.get("modeloId") ?? "");
  await ativarModelo(id, form.get("ativo") === "1", u.id);
  revalidatePath(rotaModelo(id));
  revalidatePath("/painel/contratos/modelos");
}

export interface RetornoMarcacao {
  erro?: string;
  propostas?: PropostaMarcacao[];
}

/** A IA propõe; a tela mostra cada trecho para a pessoa confirmar. */
export async function sugerirMarcacaoAcao(versaoId: string): Promise<RetornoMarcacao> {
  const u = await exigirPermissao(P.modeloGerenciar);
  if (!u.pode(P.iaUsar)) return { erro: "Você não tem permissão para usar a IA. Indique os trechos à mão." };
  try {
    const propostas = await sugerirMarcacao(versaoId, u.id);
    return propostas.length ? { propostas } : { erro: "A IA não encontrou trechos variáveis. Indique-os à mão." };
  } catch (e) {
    if (e instanceof ErroIA) return { erro: e.message };
    throw e;
  }
}

export async function aplicarMarcacaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const versaoId = String(form.get("versaoId") ?? "");
  const modeloId = String(form.get("modeloId") ?? "");
  const trechos = form.getAll("trecho").map(String);
  const campos = form.getAll("campo").map(String);
  const usar = new Set(form.getAll("usar").map(String));
  const trocas = trechos
    .map((trecho, i) => ({ trecho, marcador: campos[i] ?? "", i }))
    .filter((t) => usar.has(String(t.i)) && t.trecho.trim() && NOMES_CAMPOS.has(t.marcador))
    .map(({ trecho, marcador }) => ({ trecho, marcador }));
  const r = await tentar(() => aplicarMarcacao(versaoId, trocas, u.id));
  if ("erro" in r) return r.erro;
  revalidatePath(rotaModelo(modeloId));
  const falta = r.ok.naoAchados.length ? ` Não encontrei no documento: ${r.ok.naoAchados.join("; ")}.` : "";
  return { ok: true, mensagem: `Versão ${r.ok.versao.numero} gravada com os marcadores.${falta}` };
}

// --- Documentos da fiscalização ---------------------------------------------

const rotaDoc = (contratoId: string, fiscalizacaoId: string, documentoId?: string) =>
  `/painel/contratos/${contratoId}/fiscalizacao/${fiscalizacaoId}${documentoId ? `/documentos/${documentoId}` : ""}`;

export async function gerarDocumentoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const codigo = String(form.get("codigo") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const r = await tentar(() => gerarDocumento(fiscalizacaoId, codigo, a));
  if ("erro" in r) return r.erro;
  revalidatePath("/painel/contratos", "layout");
  redirect(rotaDoc(a.contratoId, fiscalizacaoId, r.ok.id));
}

export async function salvarTextosAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const documentoId = String(form.get("documentoId") ?? "");
  const a = await exigirAcessoDocumento(documentoId, "editar");
  const r = await tentar(() => salvarTextos(documentoId, formParaObjeto(form), a));
  if ("erro" in r) return r.erro;
  revalidatePath(rotaDoc(a.contratoId, a.fiscalizacaoId, documentoId));
  return { ok: true, mensagem: "Textos salvos e documento gerado de novo." };
}

export async function sugerirTextosAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const documentoId = String(form.get("documentoId") ?? "");
  const a = await exigirAcessoDocumento(documentoId, "editar");
  if (!a.usuario.pode(P.iaUsar)) return { erro: "Você não tem permissão para usar a IA." };
  const r = await tentar(() => sugerirTextos(documentoId, a));
  if ("erro" in r) return r.erro;
  revalidatePath(rotaDoc(a.contratoId, a.fiscalizacaoId, documentoId));
  const { preenchidos, descartados } = r.ok;
  if (!preenchidos.length && !descartados.length) return { ok: true, mensagem: "Os textos já estavam preenchidos. Apague um campo para pedir nova sugestão." };
  return {
    ok: true,
    mensagem: `${preenchidos.length ? "Sugestão da IA incluída nos campos em branco. Revise antes de aprovar." : ""}${
      descartados.length ? ` Descartei a sugestão de ${descartados.length} campo(s) porque citava valores que não estão nas notas.` : ""
    }`.trim(),
  };
}

export async function aprovarDocumentoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const documentoId = String(form.get("documentoId") ?? "");
  const a = await exigirAcessoDocumento(documentoId, "editar");
  const aprovar = form.get("aprovar") === "1";
  const r = await tentar(() => aprovarDocumento(documentoId, a, aprovar));
  if ("erro" in r) return r.erro;
  revalidatePath(rotaDoc(a.contratoId, a.fiscalizacaoId, documentoId));
  revalidatePath(rotaDoc(a.contratoId, a.fiscalizacaoId));
  return { ok: true, mensagem: aprovar ? "Documento aprovado." : "Documento reaberto para edição." };
}

/** "Gerar documentos do mês": gera tudo o que a pessoa pode gerar agora e conta o resultado. */
export async function gerarDocumentosDoMesAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const tipos = await db.tipoDocumento.findMany({ where: { ativo: true, modelos: { some: { ativo: true } } }, select: { codigo: true, nome: true } });
  const feitos: string[] = [];
  const falhas: string[] = [];
  for (const t of tipos) {
    if (t.codigo === "TRD" && !a.definitivo) continue;
    if (t.codigo === "TRP" && !a.funcoes.some((f) => f.startsWith("FISCAL_"))) continue;
    const existente = await db.documentoGerado.findFirst({ where: { fiscalizacaoId, tipoDocumento: { codigo: t.codigo }, ...(t.codigo === "TRP" ? { responsavelId: a.usuario.servidorId } : {}) }, select: { status: true } });
    if (existente?.status === "APROVADO") continue;
    const r = await tentar(() => gerarDocumento(fiscalizacaoId, t.codigo, a));
    if ("erro" in r) {
      if (t.codigo !== "TRD") falhas.push(`${t.nome}: ${r.erro.erro ?? "não foi possível gerar"}`);
    } else feitos.push(t.nome);
  }
  revalidatePath(rotaDoc(a.contratoId, fiscalizacaoId));
  if (!feitos.length && falhas.length) return { erro: falhas.join(" ") };
  if (!feitos.length) return { ok: true, mensagem: "Nada a gerar: os documentos que você pode gerar já estão aprovados." };
  return { ok: true, mensagem: `Gerados: ${feitos.join(", ")}.${falhas.length ? ` Não gerados: ${falhas.join(" ")}` : ""} Revise cada um antes de aprovar.` };
}

// --- Lista de Verificação ------------------------------------------------------

const rotaLista = (contratoId: string, fiscalizacaoId: string) => `${rotaDoc(contratoId, fiscalizacaoId)}/verificacao`;

export interface RetornoAnexo {
  erro?: string;
  anexoId?: string;
}

/** Documento do mês para a Lista (arquivo no formulário ou já gravado no Blob pelo navegador). */
export async function anexarVerificacaoAcao(form: FormData): Promise<RetornoAnexo> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const f = arquivo(form, "arquivo");
  const chave = form.get("arquivoChave");
  const r = f ? { arquivo: f } : typeof chave === "string" && chave ? { chave, nome: String(form.get("arquivoNome") ?? "documento") } : null;
  if (!r) return { erro: "Escolha o arquivo." };
  try {
    await iniciarLista(fiscalizacaoId, a.usuario.id);
    const anexo = await anexarDocumento(fiscalizacaoId, r, a.usuario.id);
    revalidatePath(rotaLista(a.contratoId, fiscalizacaoId));
    return { anexoId: anexo.id };
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: Object.values(e.campos)[0] ?? "Não consegui receber o arquivo." };
    throw e;
  }
}

export interface RetornoConferencia {
  erro?: string;
  itens?: number;
}

export async function conferirVerificacaoAcao(anexoId: string): Promise<RetornoConferencia> {
  const anexo = await db.anexo.findUnique({ where: { id: anexoId }, select: { entidadeId: true } });
  if (!anexo?.entidadeId) return { erro: "Documento não encontrado." };
  const a = await exigirAcessoFiscalizacao(anexo.entidadeId, "editar");
  if (!a.usuario.pode(P.iaUsar)) return { erro: "Você não tem permissão para usar a IA." };
  try {
    const r = await conferirComIA(anexoId, a);
    revalidatePath(rotaLista(a.contratoId, anexo.entidadeId));
    return { itens: r.itens };
  } catch (e) {
    if (e instanceof ErroIA) return { erro: e.message };
    if (e instanceof ErroValidacao) return { erro: Object.values(e.campos)[0] };
    throw e;
  }
}

export async function removerVerificacaoAcao(form: FormData) {
  const anexoId = String(form.get("anexoId") ?? "");
  const anexo = await db.anexo.findUnique({ where: { id: anexoId }, select: { entidadeId: true } });
  if (!anexo?.entidadeId) return;
  const a = await exigirAcessoFiscalizacao(anexo.entidadeId, "editar");
  await removerDocumento(anexoId, a.usuario.id);
  revalidatePath(rotaLista(a.contratoId, anexo.entidadeId));
}

export async function iniciarListaAcao(form: FormData) {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  await iniciarLista(fiscalizacaoId, a.usuario.id);
  revalidatePath("/painel/contratos", "layout");
  redirect(rotaLista(a.contratoId, fiscalizacaoId));
}

export async function salvarRespostasAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const ids = form.getAll("item").map(String);
  const d = schemaRespostas.safeParse({
    fiscalizacaoId,
    respostas: ids.map((id) => ({ id, resposta: String(form.get(`resposta-${id}`) ?? ""), observacao: String(form.get(`obs-${id}`) ?? "") })),
  });
  if (!d.success) return { erro: "Confira as respostas." };
  const r = await tentar(() => salvarRespostas(d.data, a.usuario.id));
  if ("erro" in r) return { erros: r.erro.erros, erro: "Corrija os itens marcados." };
  // A Lista já gerada (e ainda em revisão) é refeita com as respostas novas
  const lista = await db.documentoGerado.findFirst({ where: { fiscalizacaoId, tipoDocumento: { codigo: "LISTA_VERIFICACAO" } }, select: { status: true } });
  let extra = "";
  if (lista?.status === "RASCUNHO") {
    const g = await tentar(() => gerarDocumento(fiscalizacaoId, "LISTA_VERIFICACAO", a));
    extra = "ok" in g ? " A Lista de Verificação foi gerada de novo com as respostas." : "";
  }
  revalidatePath(rotaLista(a.contratoId, fiscalizacaoId));
  revalidatePath(rotaDoc(a.contratoId, fiscalizacaoId));
  return { ok: true, mensagem: `Respostas salvas.${extra}` };
}

export async function salvarItensAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const modeloId = String(form.get("modeloId") ?? "");
  const perguntas = form.getAll("pergunta").map(String);
  const documentos = form.getAll("documento").map(String);
  const obrigatorios = new Set(form.getAll("obrigatorio").map(String));
  const r = await tentar(() =>
    salvarItensVerificacao(
      modeloId,
      perguntas.map((pergunta, i) => ({ pergunta, documento: documentos[i] ?? null, obrigatorio: obrigatorios.has(String(i)) })),
      u.id,
    ),
  );
  if ("erro" in r) return { erro: r.erro.erros?.itens ?? "Confira os itens." };
  revalidatePath(rotaModelo(modeloId));
  return { ok: true, mensagem: `${r.ok} itens salvos. Valem para as listas abertas daqui em diante.` };
}

// --- Guia do Contratos.gov.br --------------------------------------------------

export async function salvarGuiaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.modeloGerenciar);
  const abasCampo = form.getAll("campoAba").map(String);
  const rotulos = form.getAll("campoRotulo").map(String);
  const origens = form.getAll("campoOrigem").map(String);
  const ajudas = form.getAll("campoAjuda").map(String);
  const d = schemaGuia.safeParse({
    ...formParaObjeto(form),
    abas: form.getAll("aba").map(String),
    campos: rotulos.map((rotulo, i) => ({ aba: abasCampo[i], rotulo, origem: origens[i], ajuda: ajudas[i] ?? "" })),
  });
  if (!d.success) return { erros: errosDoZod(d.error), erro: d.error.issues[0]?.message };
  const r = await tentar(() => salvarGuia(d.data, u.id));
  if ("erro" in r) return { erro: Object.values(r.erro.erros ?? {})[0] ?? "Confira o guia." };
  revalidatePath("/painel/contratos/guia");
  return { ok: true, mensagem: `Versão ${r.ok.versao} do guia gravada. Já vale para todas as notas.` };
}
