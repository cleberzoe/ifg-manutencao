"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { publicar } from "@/core/tempo-real";
import { exigirPermissao, exigirUsuario } from "@/core/auth/sessao";
import { errosDoZod, type EstadoForm } from "@/core/acoes";
import type { StatusOrdem } from "@/generated/prisma/enums";
import { P } from "./permissoes";
import { gerarOrdens } from "./servicos/agenda";

const vazio = (v: unknown) => (v === "" ? null : v);
const dataLocal = (v: string) => new Date(`${v}:00-03:00`);

const schemaServico = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(3, "Dê um nome ao serviço."),
  descricao: z.preprocess(vazio, z.string().trim().nullable()),
  periodicidade: z.enum(["DIARIA", "SEMANAL", "MENSAL", "ANUAL"]),
  intervalo: z.coerce.number().int().min(1, "Mínimo 1.").max(60),
  inicio: z.string().min(10, "Escolha a data da primeira vez."),
  duracaoMin: z.coerce.number().int().min(15).max(24 * 60),
  usuarioId: z.preprocess(vazio, z.string().nullable()),
  fornecedorId: z.preprocess(vazio, z.string().nullable()),
  contratoRef: z.preprocess(vazio, z.string().trim().nullable()),
  checklist: z.string().default(""),
  ativo: z.boolean(),
  localIds: z.array(z.string()).min(1, "Escolha pelo menos um local."),
});

export async function salvarServicoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.agendaGerenciar);
  const d = schemaServico.safeParse({ ...Object.fromEntries(form), ativo: form.get("ativo") === "on", localIds: form.getAll("localIds") });
  if (!d.success) return { erros: errosDoZod(d.error) };
  const inicioEm = dataLocal(d.data.inicio);
  const itens = d.data.checklist.split("\n").map((t) => t.trim()).filter(Boolean);
  const dados = {
    nome: d.data.nome,
    descricao: d.data.descricao,
    periodicidade: d.data.periodicidade,
    intervalo: d.data.intervalo,
    duracaoMin: d.data.duracaoMin,
    localIds: d.data.localIds,
    responsavelTipo: d.data.fornecedorId ? ("TERCEIRIZADA" as const) : ("TECNICO" as const),
    usuarioId: d.data.usuarioId,
    fornecedorId: d.data.fornecedorId,
    contratoRef: d.data.contratoRef,
    ativo: d.data.ativo,
  };
  const atual = d.data.id ? await db.servicoRecorrente.findUnique({ where: { id: d.data.id } }) : null;
  const s = await db.$transaction(async (tx) => {
    const reiniciar = !atual || atual.inicioEm.getTime() !== inicioEm.getTime() || atual.periodicidade !== dados.periodicidade || atual.intervalo !== dados.intervalo;
    const serv = atual
      ? await tx.servicoRecorrente.update({ where: { id: atual.id }, data: { ...dados, inicioEm, ...(reiniciar ? { proximaEm: inicioEm } : {}) } })
      : await tx.servicoRecorrente.create({ data: { ...dados, inicioEm, proximaEm: inicioEm, createdById: u.id } });
    if (atual && reiniciar) {
      // Recria as ordens futuras ainda não iniciadas
      await tx.ordemServico.deleteMany({ where: { servicoId: serv.id, status: "PREVISTA", previstaPara: { gte: new Date() } } });
      const ultima = await tx.ordemServico.findFirst({ where: { servicoId: serv.id }, orderBy: { previstaPara: "desc" } });
      if (ultima && ultima.previstaPara >= inicioEm) await tx.servicoRecorrente.update({ where: { id: serv.id }, data: { proximaEm: new Date(ultima.previstaPara.getTime() + 1) } });
    }
    await tx.checklistItem.deleteMany({ where: { servicoId: serv.id } });
    await tx.checklistItem.createMany({ data: itens.map((texto, ordem) => ({ texto, ordem, servicoId: serv.id })) });
    if (!dados.ativo) await tx.ordemServico.updateMany({ where: { servicoId: serv.id, status: "PREVISTA", previstaPara: { gte: new Date() } }, data: { status: "CANCELADA" } });
    await auditar({ usuarioId: u.id, acao: atual ? "atualizar" : "criar", entidade: "manutencao.servico", entidadeId: serv.id, dados: { ...dados, inicioEm: inicioEm.toISOString() } }, tx);
    return serv;
  });
  await gerarOrdens();
  revalidatePath("/painel/manutencao", "layout");
  redirect(`/painel/manutencao/servicos?salvo=${s.id}`);
}

export async function marcarItemAcao(itemId: string, feito: boolean) {
  const u = await exigirPermissao(P.osExecutar);
  const item = await db.checklistItem.update({ where: { id: itemId }, data: { feito, feitoPorId: feito ? u.id : null, feitoEm: feito ? new Date() : null } });
  if (item.ordemId) {
    const os = await db.ordemServico.update({ where: { id: item.ordemId }, data: { version: { increment: 1 }, ...(feito ? { status: "EM_EXECUCAO" as const } : {}) } });
    await publicar({ modulo: "manutencao", tipo: "ordem.atualizada", id: os.id, version: os.version, por: u.id });
    revalidatePath(`/painel/manutencao/ordens/${os.id}`);
  }
}

export async function mudarOrdemAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.osExecutar);
  const id = String(form.get("id"));
  const status = String(form.get("status")) as StatusOrdem;
  const version = Number(form.get("version"));
  const observacao = String(form.get("observacao") ?? "").trim() || null;
  if (status === "CANCELADA" && !u.pode(P.agendaGerenciar)) return { erro: "Seu papel não permite cancelar ordens." };
  if (status === "CANCELADA" && !observacao) return { erro: "Escreva o motivo do cancelamento." };
  const previsao = String(form.get("previstaPara") ?? "");
  const r = await db.ordemServico.updateMany({
    where: { id, version },
    data: {
      status,
      observacao,
      concluidaEm: status === "CONCLUIDA" ? new Date() : null,
      ...(previsao && u.pode(P.agendaGerenciar) ? { previstaPara: dataLocal(previsao) } : {}),
      version: { increment: 1 },
    },
  });
  if (!r.count) return { erro: "Outra pessoa alterou esta ordem enquanto você editava. Os dados foram atualizados: confira e tente de novo." };
  await auditar({ usuarioId: u.id, acao: "status", entidade: "manutencao.ordem", entidadeId: id, dados: { status } });
  await publicar({ modulo: "manutencao", tipo: "ordem.atualizada", id, version: version + 1, por: u.id, resumo: "Ordem de serviço atualizada" });
  revalidatePath("/painel/manutencao", "layout");
  return { ok: true, mensagem: "Ordem de serviço atualizada." };
}

const schemaEvento = z.object({
  titulo: z.string().trim().min(3, "Dê um título."),
  tipo: z.enum(["VISITA_TERCEIRO", "INDISPONIBILIDADE", "OUTRO"]),
  descricao: z.preprocess(vazio, z.string().trim().nullable()),
  inicio: z.string().min(10, "Informe o início."),
  fim: z.string().min(10, "Informe o fim."),
  localId: z.preprocess(vazio, z.string().nullable()),
  fornecedorId: z.preprocess(vazio, z.string().nullable()),
});

export async function criarEventoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.agendaGerenciar);
  const d = schemaEvento.safeParse(Object.fromEntries(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const inicio = dataLocal(d.data.inicio);
  const fim = dataLocal(d.data.fim);
  if (fim <= inicio) return { erros: { fim: "O fim precisa ser depois do início." } };
  const e = await db.eventoAgenda.create({ data: { ...d.data, inicio, fim, createdById: u.id } });
  await auditar({ usuarioId: u.id, acao: "criar", entidade: "manutencao.evento", entidadeId: e.id, dados: { titulo: e.titulo } });
  await publicar({ modulo: "manutencao", tipo: "agenda.atualizada", por: u.id, resumo: `Agenda: ${e.titulo}` });
  revalidatePath("/painel/manutencao/agenda");
  return { ok: true, mensagem: "Evento incluído na agenda." };
}

export async function excluirEventoAcao(form: FormData) {
  const u = await exigirPermissao(P.agendaGerenciar);
  const id = String(form.get("id"));
  await db.eventoAgenda.delete({ where: { id } });
  await auditar({ usuarioId: u.id, acao: "excluir", entidade: "manutencao.evento", entidadeId: id });
  revalidatePath("/painel/manutencao/agenda");
  redirect("/painel/manutencao/agenda");
}

/** Cria (ou troca) o link secreto do calendário iCal da pessoa. */
export async function gerarTokenAgendaAcao() {
  const u = await exigirUsuario();
  await db.usuario.update({ where: { id: u.id }, data: { tokenAgenda: randomBytes(24).toString("base64url") } });
  revalidatePath("/painel/manutencao/agenda");
}
