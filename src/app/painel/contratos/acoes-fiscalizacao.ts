"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { lerDia } from "@/modules/contratos/datas";
import { P } from "@/modules/contratos/permissoes";
import { desativarItemOuEmpenho, salvarEmpenho, salvarItemContrato, schemaEmpenho, schemaItemContrato } from "@/modules/contratos/servico";
import { exigirAcessoFiscalizacao, exigirAcessoNota, exigirFiscalizacao } from "@/modules/contratos/fiscalizacao/acesso";
import {
  adicionarGlosa,
  confirmarNota,
  criarFiscalizacao,
  excluirNota,
  importarXml,
  lerNotaPorArquivo,
  marcarLancada,
  mudarStatus,
  removerGlosa,
  salvarConfiguracao,
  salvarNota,
  schemaConfiguracao,
  schemaGlosa,
  schemaNota,
  schemaNovaFiscalizacao,
  schemaStatus,
  type ArquivoRecebido,
} from "@/modules/contratos/fiscalizacao/servico";

const rota = (contratoId: string, fiscalizacaoId?: string) => `/painel/contratos/${contratoId}${fiscalizacaoId ? `/fiscalizacao/${fiscalizacaoId}` : ""}`;

async function tentar(f: () => Promise<unknown>): Promise<EstadoForm | null> {
  try {
    await f();
    return null;
  } catch (e) {
    if (e instanceof ErroValidacao) return { erros: e.campos };
    throw e;
  }
}

const arquivo = (form: FormData, nome: string) => {
  const f = form.get(nome);
  return f instanceof File && f.size > 0 ? f : null;
};

/** Arquivo do formulário ou, com envio direto ao Blob, a chave gravada pelo navegador. */
const recebido = (form: FormData, nome: string): ArquivoRecebido | null => {
  const f = arquivo(form, nome);
  if (f) return { arquivo: f };
  const chave = form.get(`${nome}Chave`);
  return typeof chave === "string" && chave ? { chave, nome: String(form.get(`${nome}Nome`) ?? "nota") } : null;
};

// --- Itens e empenhos do contrato (gestão de contratos) ---------------------

export async function salvarItemAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaItemContrato.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const erro = await tentar(() => salvarItemContrato(d.data, u.id));
  if (erro) return erro;
  revalidatePath(rota(d.data.contratoId));
  return { ok: true, mensagem: "Item incluído." };
}

export async function salvarEmpenhoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaEmpenho.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const erro = await tentar(() => salvarEmpenho(d.data, u.id));
  if (erro) return erro;
  revalidatePath(rota(d.data.contratoId));
  return { ok: true, mensagem: "Empenho incluído." };
}

export async function desativarAcao(form: FormData) {
  const u = await exigirPermissao(P.gerenciar);
  const tipo = form.get("tipo") === "empenho" ? "empenho" : "item";
  const r = await desativarItemOuEmpenho(tipo, String(form.get("id")), u.id);
  revalidatePath(rota(r.contratoId));
}

// --- Fiscalização -------------------------------------------------------------

export async function criarFiscalizacaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const d = schemaNovaFiscalizacao.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const a = await exigirFiscalizacao(d.data.contratoId, "editar");
  let id = "";
  const erro = await tentar(async () => {
    id = (await criarFiscalizacao(d.data, a.usuario.id)).id;
  });
  if (erro) return erro;
  revalidatePath("/painel/contratos", "layout");
  redirect(rota(d.data.contratoId, id));
}

export async function mudarStatusAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const d = schemaStatus.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const a = await exigirAcessoFiscalizacao(d.data.id, "editar");
  const erro = await tentar(() => mudarStatus(d.data, a));
  if (erro) return erro;
  revalidatePath(rota(a.contratoId, d.data.id));
  return { ok: true };
}

export interface RetornoLeitura {
  erro?: string;
  destino?: string;
  aviso?: string | null;
}

/** XML da nota (com o PDF de mesmo nome, se houver): leitura sem IA. */
export async function lerXmlAcao(form: FormData): Promise<RetornoLeitura> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const xml = arquivo(form, "xml");
  if (!xml) return { erro: "Escolha o arquivo XML da nota." };
  try {
    const n = await importarXml(fiscalizacaoId, xml, recebido(form, "arquivo"), a.usuario.id);
    revalidatePath(rota(a.contratoId, fiscalizacaoId));
    return { destino: `${rota(a.contratoId, fiscalizacaoId)}/notas/${n.id}` };
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: Object.values(e.campos)[0] ?? "Não consegui ler o XML." };
    throw e;
  }
}

/** Um arquivo por chamada (PDF ou foto), para caber no tempo máximo da função e mostrar o progresso. */
export async function lerArquivoAcao(form: FormData): Promise<RetornoLeitura> {
  const fiscalizacaoId = String(form.get("fiscalizacaoId") ?? "");
  const a = await exigirAcessoFiscalizacao(fiscalizacaoId, "editar");
  const r = recebido(form, "arquivo");
  if (!r) return { erro: "Escolha o arquivo da nota." };
  try {
    const x = await lerNotaPorArquivo(fiscalizacaoId, r, a.usuario.id, a.usuario.pode(P.iaUsar) ? undefined : null);
    revalidatePath(rota(a.contratoId, fiscalizacaoId));
    const base = rota(a.contratoId, fiscalizacaoId);
    return x.tipo === "nota" ? { destino: `${base}/notas/${x.notaId}` } : { destino: `${base}/notas/nova?arquivo=${x.anexoId}`, aviso: x.aviso };
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: Object.values(e.campos)[0] ?? "Não consegui receber o arquivo." };
    throw e;
  }
}

export async function salvarNotaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const d = schemaNota.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const a = d.data.id ? await exigirAcessoNota(d.data.id, "editar") : await exigirAcessoFiscalizacao(d.data.fiscalizacaoId, "editar");
  let notaId = d.data.id ?? "";
  const erro = await tentar(async () => {
    notaId = (await salvarNota(d.data, arquivo(form, "arquivo"), a.usuario.id)).id;
  });
  if (erro) return erro;
  revalidatePath("/painel/contratos", "layout");
  redirect(`${rota(a.contratoId, d.data.fiscalizacaoId)}/notas/${notaId}?salvo=1`);
}

export async function confirmarNotaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const notaId = String(form.get("notaId") ?? "");
  const a = await exigirAcessoNota(notaId, "editar");
  const erro = await tentar(() => confirmarNota(notaId, a.usuario.id));
  if (erro) return { erro: "A nota ainda tem divergências. Corrija os pontos marcados em vermelho.", erros: erro.erros };
  revalidatePath(rota(a.contratoId, a.fiscalizacaoId));
  revalidatePath(`${rota(a.contratoId, a.fiscalizacaoId)}/notas/${notaId}`);
  return { ok: true, mensagem: "Nota conferida." };
}

export async function excluirNotaAcao(form: FormData) {
  const notaId = String(form.get("notaId") ?? "");
  const a = await exigirAcessoNota(notaId, "editar");
  await excluirNota(notaId, a.usuario.id);
  revalidatePath("/painel/contratos", "layout");
  redirect(rota(a.contratoId, a.fiscalizacaoId));
}

export async function marcarLancadaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const notaId = String(form.get("notaId") ?? "");
  const a = await exigirAcessoNota(notaId, "editar");
  const data = lerDia(String(form.get("data") ?? ""));
  if (!data) return { erros: { data: "Informe a data do lançamento." } };
  await marcarLancada(notaId, data, a.usuario.id);
  revalidatePath(`${rota(a.contratoId, a.fiscalizacaoId)}/notas/${notaId}`);
  revalidatePath(`${rota(a.contratoId, a.fiscalizacaoId)}/notas/${notaId}/contratosgov`);
  return { ok: true, mensagem: "Lançamento registrado." };
}

export async function adicionarGlosaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const d = schemaGlosa.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const a = await exigirAcessoNota(d.data.notaId, "editar");
  const erro = await tentar(() => adicionarGlosa(d.data, a.usuario.id));
  if (erro) return erro;
  revalidatePath(`${rota(a.contratoId, a.fiscalizacaoId)}/notas/${d.data.notaId}`);
  return { ok: true, mensagem: "Glosa registrada. Confira a nota de novo." };
}

export async function removerGlosaAcao(form: FormData) {
  const id = String(form.get("id") ?? "");
  const notaId = String(form.get("notaId") ?? "");
  const a = await exigirAcessoNota(notaId, "editar");
  await removerGlosa(id, a.usuario.id);
  revalidatePath(`${rota(a.contratoId, a.fiscalizacaoId)}/notas/${notaId}`);
}

export async function salvarConfiguracaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaConfiguracao.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  await salvarConfiguracao(d.data, u.id);
  revalidatePath("/painel/contratos/configuracao");
  return { ok: true, mensagem: "Configuração salva." };
}
