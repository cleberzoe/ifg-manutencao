"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { proximoProtocolo } from "@/core/protocolo";
import { publicar } from "@/core/tempo-real";
import { notificar } from "@/core/notificacoes";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, type EstadoForm } from "@/core/acoes";
import type { StatusSolicitacao } from "@/generated/prisma/enums";
import { P } from "./permissoes";
import { podeEditarItens, ROTULO_SOLICITACAO, validarMudancaSolicitacao } from "./materiais";
import { usuariosComPermissao } from "./servicos/notificacoes";
import { mudarStatus } from "./servicos/chamados";
import { transicaoPermitida } from "./regras";

const vazio = (v: unknown) => (v === "" ? null : v);
const decimal = (msg: string) => z.preprocess((v) => (typeof v === "string" ? v.replace(",", ".") : v), z.coerce.number().positive(msg));

const schemaItem = z.object({
  descricao: z.string().trim().min(2, "Descreva o item."),
  quantidade: decimal("Quantidade maior que zero."),
  unidade: z.string().trim().min(1, "Informe a unidade."),
  valorEstimado: z.preprocess((v) => (v === "" ? null : typeof v === "string" ? v.replace(",", ".") : v), z.coerce.number().nonnegative().nullable()),
  codigoCatmat: z.preprocess(vazio, z.string().trim().nullable()),
  naturezaDespesa: z.preprocess(vazio, z.string().trim().nullable()),
});

const schema = z.object({
  id: z.string().optional(),
  justificativa: z.string().trim().min(10, "Explique em pelo menos uma frase para que serve o material."),
  localId: z.preprocess(vazio, z.string().nullable()),
  chamadoId: z.preprocess(vazio, z.string().nullable()),
  urgencia: z.enum(["NORMAL", "ALTA", "URGENTE"]),
  links: z.string().default(""),
  enviar: z.boolean(),
  itens: z.array(schemaItem).min(1, "Inclua pelo menos um item."),
});

/** Cria ou edita a solicitação (rascunho) e, se pedido, envia. */
export async function salvarSolicitacaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.materialSolicitar);
  const n = form.getAll("item_descricao").length;
  const col = (k: string) => form.getAll(k).map(String);
  const itens = Array.from({ length: n }, (_, i) => ({
    descricao: col("item_descricao")[i],
    quantidade: col("item_quantidade")[i],
    unidade: col("item_unidade")[i],
    valorEstimado: col("item_valor")[i],
    codigoCatmat: col("item_catmat")[i],
    naturezaDespesa: col("item_natureza")[i],
  })).filter((it) => it.descricao?.trim());
  const d = schema.safeParse({ ...Object.fromEntries(form), enviar: form.get("enviar") === "1", itens });
  if (!d.success) return { erros: errosDoZod(d.error) };

  const links = d.data.links.split(/\s+/).filter((l) => /^https?:\/\//.test(l)).slice(0, 10);
  const atual = d.data.id ? await db.solicitacaoMaterial.findUnique({ where: { id: d.data.id } }) : null;
  if (atual && !podeEditarItens(atual.status, atual.solicitanteId === u.id)) return { erro: "Só é possível editar rascunhos seus." };

  const s = await db.$transaction(async (tx) => {
    const dados = { justificativa: d.data.justificativa, localId: d.data.localId, chamadoId: d.data.chamadoId, urgencia: d.data.urgencia, links };
    const sol = atual
      ? await tx.solicitacaoMaterial.update({ where: { id: atual.id }, data: { ...dados, version: { increment: 1 } } })
      : await tx.solicitacaoMaterial.create({ data: { ...dados, solicitanteId: u.id, createdById: u.id } });
    await tx.itemSolicitacao.deleteMany({ where: { solicitacaoId: sol.id } });
    await tx.itemSolicitacao.createMany({ data: d.data.itens.map((it, ordem) => ({ ...it, ordem, solicitacaoId: sol.id })) });
    if (d.data.enviar) {
      const numero = sol.numero ?? (await proximoProtocolo("MAT", new Date(), tx));
      await tx.solicitacaoMaterial.update({ where: { id: sol.id }, data: { status: "ENVIADA", numero, enviadaEm: new Date() } });
      await tx.solicitacaoEvento.create({ data: { solicitacaoId: sol.id, statusDe: "RASCUNHO", statusPara: "ENVIADA", usuarioId: u.id } });
    }
    await auditar({ usuarioId: u.id, acao: d.data.enviar ? "enviar" : "salvar", entidade: "manutencao.solicitacao", entidadeId: sol.id, dados: { itens: d.data.itens.length } }, tx);
    return sol;
  });

  if (d.data.enviar) await aoEnviar(s.id, u.id);
  revalidatePath("/painel/manutencao/materiais");
  redirect(`/painel/manutencao/materiais/${s.id}?${d.data.enviar ? "enviada=1" : "salva=1"}`);
}

/** Avisa a GEAD e, se veio de um chamado, coloca o chamado em "Aguardando material". */
async function aoEnviar(id: string, usuarioId: string) {
  const s = await db.solicitacaoMaterial.findUniqueOrThrow({ where: { id } });
  await notificar(await usuariosComPermissao(P.materialAprovar), { titulo: `Nova solicitação de material ${s.numero}`, corpo: s.justificativa.slice(0, 120), link: `/painel/manutencao/materiais/${id}` });
  if (s.chamadoId) {
    const c = await db.chamado.findUnique({ where: { id: s.chamadoId } });
    if (c && transicaoPermitida(c.status, "AGUARDANDO")) {
      const { usuarioAtual } = await import("@/core/auth/sessao");
      const u = await usuarioAtual();
      if (u) {
        // Usa a regra do chamado; quem só solicita material sem poder mexer no chamado deixa como está
        await mudarStatus(c.id, c.version, { para: "AGUARDANDO", justificativa: `Aguardando material (${s.numero}).` }, u).catch(() => {});
      }
    }
    await db.chamadoEvento.create({ data: { chamadoId: s.chamadoId, tipo: "MATERIAL", texto: `Solicitação de material ${s.numero} enviada.`, usuarioId } });
  }
  await publicar({ modulo: "manutencao", tipo: "material.atualizado", id, por: usuarioId, resumo: `Material: ${s.numero} enviada` });
}

export async function mudarSolicitacaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.materialSolicitar);
  const id = String(form.get("id"));
  const para = String(form.get("para")) as StatusSolicitacao;
  const comentario = String(form.get("comentario") ?? "").trim() || null;
  const s = await db.solicitacaoMaterial.findUnique({ where: { id }, include: { _count: { select: { itens: true } } } });
  if (!s) return { erro: "Solicitação não encontrada." };
  if (s.version !== Number(form.get("version"))) return { erro: "Outra pessoa alterou esta solicitação. Os dados foram atualizados: confira e tente de novo." };
  const erro = validarMudancaSolicitacao(s.status, para, { dono: s.solicitanteId === u.id, pode: u.pode, itens: s._count.itens, comentario });
  if (erro) return { erro };
  await db.$transaction(async (tx) => {
    const numero = para === "ENVIADA" ? (s.numero ?? (await proximoProtocolo("MAT", new Date(), tx))) : s.numero;
    await tx.solicitacaoMaterial.update({
      where: { id },
      data: {
        status: para,
        numero,
        enviadaEm: para === "ENVIADA" ? new Date() : undefined,
        decididaEm: para === "APROVADA" || para === "RECUSADA" ? new Date() : undefined,
        atendidaEm: para === "ATENDIDA" ? new Date() : undefined,
        version: { increment: 1 },
      },
    });
    await tx.solicitacaoEvento.create({ data: { solicitacaoId: id, statusDe: s.status, statusPara: para, texto: comentario, usuarioId: u.id } });
    await auditar({ usuarioId: u.id, acao: "status", entidade: "manutencao.solicitacao", entidadeId: id, dados: { de: s.status, para } }, tx);
  });
  if (para === "ENVIADA") await aoEnviar(id, u.id);
  else if (s.solicitanteId !== u.id) {
    await notificar([s.solicitanteId], { titulo: `Sua solicitação ${s.numero}: ${ROTULO_SOLICITACAO[para]}`, corpo: comentario ?? undefined, link: `/painel/manutencao/materiais/${id}` });
  }
  await publicar({ modulo: "manutencao", tipo: "material.atualizado", id, por: u.id, resumo: `Material ${s.numero}: ${ROTULO_SOLICITACAO[para]}` });
  revalidatePath("/painel/manutencao/materiais", "layout");
  return { ok: true, mensagem: `Solicitação ${ROTULO_SOLICITACAO[para].toLowerCase()}.` };
}

export async function comentarSolicitacaoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.materialSolicitar);
  const id = String(form.get("id"));
  const texto = String(form.get("comentario") ?? "").trim();
  if (!texto) return { erro: "Escreva o comentário." };
  const s = await db.solicitacaoMaterial.findUnique({ where: { id } });
  if (!s || (s.solicitanteId !== u.id && !u.pode(P.materialAprovar))) return { erro: "Sem acesso a esta solicitação." };
  await db.solicitacaoEvento.create({ data: { solicitacaoId: id, texto, usuarioId: u.id } });
  const alvo = s.solicitanteId === u.id ? await usuariosComPermissao(P.materialAprovar) : [s.solicitanteId];
  await notificar(alvo.filter((x) => x !== u.id), { titulo: `Comentário na solicitação ${s.numero ?? "(rascunho)"}`, corpo: texto.slice(0, 120), link: `/painel/manutencao/materiais/${id}` });
  revalidatePath(`/painel/manutencao/materiais/${id}`);
  return { ok: true, mensagem: "Comentário enviado." };
}
