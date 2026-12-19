import { db } from "@/core/db";
import { auditar } from "@/core/auditoria";
import { publicar } from "@/core/tempo-real";
import { notificar } from "@/core/notificacoes";
import { salvarImagem } from "@/core/arquivos/imagens";
import { ErroValidacao } from "@/core/erros";
import type { UsuarioAtual } from "@/core/auth/sessao";
import type { Prisma } from "@/generated/prisma/client";
import type { Prioridade, StatusChamado, TipoResponsavel } from "@/generated/prisma/enums";
import { P } from "../permissoes";
import { calcularPrazo, horasDePrazo, ROTULO_PRIORIDADE, ROTULO_STATUS, STATUS_ABERTOS, validarMudanca } from "../regras";

/** Erro de edição simultânea: outra pessoa salvou antes. */
export class ErroConflito extends Error {
  constructor() {
    super("Outra pessoa alterou este chamado enquanto você editava. Os dados foram atualizados: confira e tente de novo.");
  }
}

export interface FiltroChamados {
  status?: StatusChamado[];
  prioridade?: Prioridade[];
  categoriaId?: string;
  localId?: string; // inclui os locais filhos
  responsavelId?: string; // "eu" é resolvido antes
  prazo?: "vencidos" | "vencendo";
  busca?: string;
  de?: Date;
  ate?: Date;
}

/** Ids de um local e todos os seus descendentes. */
export async function locaisDescendentes(localId: string): Promise<string[]> {
  const todos = await db.local.findMany({ select: { id: true, paiId: true } });
  const r = [localId];
  for (let i = 0; i < r.length; i++) for (const l of todos) if (l.paiId === r[i]) r.push(l.id);
  return r;
}

export async function whereChamados(f: FiltroChamados): Promise<Prisma.ChamadoWhereInput> {
  const w: Prisma.ChamadoWhereInput = {};
  if (f.status?.length) w.status = { in: f.status };
  if (f.prioridade?.length) w.prioridade = { in: f.prioridade };
  if (f.categoriaId) w.categoriaId = f.categoriaId;
  if (f.localId) w.localId = { in: await locaisDescendentes(f.localId) };
  if (f.responsavelId) w.atribuicoes = { some: { ativa: true, usuarioId: f.responsavelId } };
  const agora = new Date();
  if (f.prazo === "vencidos") Object.assign(w, { status: { in: STATUS_ABERTOS }, prazoEm: { lt: agora } });
  if (f.prazo === "vencendo") Object.assign(w, { status: { in: STATUS_ABERTOS }, prazoEm: { gte: agora, lt: new Date(agora.getTime() + 24 * 3_600_000) } });
  if (f.busca) {
    const q = f.busca.trim();
    w.OR = [
      { protocolo: { contains: q, mode: "insensitive" } },
      { descricao: { contains: q, mode: "insensitive" } },
      { local: { nome: { contains: q, mode: "insensitive" } } },
    ];
  }
  if (f.de || f.ate) w.createdAt = { gte: f.de, lte: f.ate };
  return w;
}

export const incluirLista = {
  local: { select: { id: true, nome: true, codigo: true } },
  categoria: { select: { id: true, nome: true, icone: true } },
  atribuicoes: { where: { ativa: true }, select: { id: true, tipo: true, usuarioId: true, equipe: true, fornecedorId: true } },
} satisfies Prisma.ChamadoInclude;

export async function listarChamados(f: FiltroChamados, take = 200) {
  return db.chamado.findMany({
    where: await whereChamados(f),
    include: incluirLista,
    orderBy: [{ prazoEm: "asc" }, { createdAt: "desc" }],
    take,
  });
}

export type ChamadoLista = Awaited<ReturnType<typeof listarChamados>>[number];

/** Atualiza o chamado só se a versão for a mesma que a pessoa estava vendo. */
async function atualizarComVersao(id: string, version: number, data: Prisma.ChamadoUncheckedUpdateManyInput, tx: Prisma.TransactionClient) {
  const r = await tx.chamado.updateMany({ where: { id, version }, data: { ...data, version: { increment: 1 } } });
  if (r.count === 0) throw new ErroConflito();
}

async function depois(id: string, u: UsuarioAtual, resumo: string) {
  const c = await db.chamado.findUniqueOrThrow({ where: { id }, select: { version: true } });
  await publicar({ modulo: "manutencao", tipo: "chamado.atualizado", id, version: c.version, por: u.id, resumo });
}

export interface DadosMudancaStatus {
  para: StatusChamado;
  justificativa?: string | null;
  duplicadoDeProtocolo?: string | null;
  agendadoPara?: Date | null;
  publico?: boolean;
}

export async function mudarStatus(id: string, version: number, d: DadosMudancaStatus, u: UsuarioAtual) {
  const c = await db.chamado.findUnique({ where: { id } });
  if (!c) throw new ErroValidacao({ status: "Chamado não encontrado." });
  if (c.version !== version) throw new ErroConflito();
  let duplicadoDeId: string | null = null;
  if (d.para === "DUPLICADO" && d.duplicadoDeProtocolo) {
    const orig = await db.chamado.findUnique({ where: { protocolo: d.duplicadoDeProtocolo.trim().toUpperCase() } });
    if (!orig || orig.id === id) throw new ErroValidacao({ duplicadoDe: "Protocolo original não encontrado." });
    duplicadoDeId = orig.id;
  }
  const erro = validarMudanca({ de: c.status, para: d.para, justificativa: d.justificativa, duplicadoDeId, agendadoPara: d.agendadoPara }, u.pode);
  if (erro) throw new ErroValidacao({ status: erro });

  await db.$transaction(async (tx) => {
    await atualizarComVersao(
      id,
      version,
      {
        status: d.para,
        concluidoEm: d.para === "CONCLUIDO" ? new Date() : d.para === "EM_TRIAGEM" ? null : undefined,
        agendadoPara: d.para === "AGENDADO" ? d.agendadoPara : undefined,
        duplicadoDeId: d.para === "DUPLICADO" ? duplicadoDeId : undefined,
      },
      tx,
    );
    await tx.chamadoEvento.create({
      data: {
        chamadoId: id,
        tipo: "STATUS",
        publico: true,
        statusDe: c.status,
        statusPara: d.para,
        texto: d.justificativa?.trim() || null,
        usuarioId: u.id,
        dados: d.agendadoPara ? { agendadoPara: d.agendadoPara.toISOString() } : undefined,
      },
    });
    if (d.para === "DUPLICADO" && duplicadoDeId) {
      await tx.chamado.update({ where: { id: duplicadoDeId }, data: { reforcos: { increment: 1 + c.reforcos } } });
    }
    await auditar({ usuarioId: u.id, acao: "status", entidade: "manutencao.chamado", entidadeId: id, dados: { de: c.status, para: d.para } }, tx);
  });
  await depois(id, u, `${c.protocolo}: ${ROTULO_STATUS[d.para]}`);
}

export async function mudarPrioridade(id: string, version: number, prioridade: Prioridade, u: UsuarioAtual) {
  if (!u.pode(P.chamadoTriar)) throw new ErroValidacao({ prioridade: "Seu papel não permite mudar a prioridade." });
  const c = await db.chamado.findUniqueOrThrow({ where: { id } });
  const prazos = await db.prazoAtendimento.findMany();
  await db.$transaction(async (tx) => {
    await atualizarComVersao(id, version, { prioridade, prazoEm: calcularPrazo(c.createdAt, horasDePrazo(c.categoriaId, prioridade, prazos)) }, tx);
    await tx.chamadoEvento.create({
      data: { chamadoId: id, tipo: "PRIORIDADE", texto: `Prioridade: ${ROTULO_PRIORIDADE[c.prioridade]} → ${ROTULO_PRIORIDADE[prioridade]}`, usuarioId: u.id },
    });
    await auditar({ usuarioId: u.id, acao: "prioridade", entidade: "manutencao.chamado", entidadeId: id, dados: { de: c.prioridade, para: prioridade } }, tx);
  });
  await depois(id, u, `${c.protocolo}: prioridade ${ROTULO_PRIORIDADE[prioridade]}`);
}

export interface DadosAtribuicao {
  tipo: TipoResponsavel;
  usuarioId?: string | null;
  equipe?: string | null;
  fornecedorId?: string | null;
  contratoRef?: string | null;
}

export async function atribuir(id: string, version: number, d: DadosAtribuicao, u: UsuarioAtual) {
  if (!u.pode(P.chamadoTriar)) throw new ErroValidacao({ atribuicao: "Seu papel não permite atribuir chamados." });
  if (d.tipo === "TECNICO" && !d.usuarioId) throw new ErroValidacao({ atribuicao: "Escolha o técnico." });
  if (d.tipo === "EQUIPE" && !d.equipe?.trim()) throw new ErroValidacao({ atribuicao: "Informe a equipe." });
  if (d.tipo === "TERCEIRIZADA" && !d.fornecedorId) throw new ErroValidacao({ atribuicao: "Escolha a empresa." });
  const c = await db.chamado.findUniqueOrThrow({ where: { id } });
  const nome =
    d.tipo === "TECNICO"
      ? (await db.usuario.findUnique({ where: { id: d.usuarioId! } }))?.nome
      : d.tipo === "TERCEIRIZADA"
        ? (await db.fornecedor.findUnique({ where: { id: d.fornecedorId! } }))?.razaoSocial
        : d.equipe;
  await db.$transaction(async (tx) => {
    await atualizarComVersao(id, version, { fornecedorId: d.tipo === "TERCEIRIZADA" ? d.fornecedorId : null, contratoRef: d.contratoRef ?? null }, tx);
    await tx.atribuicao.updateMany({ where: { chamadoId: id, ativa: true }, data: { ativa: false } });
    await tx.atribuicao.create({
      data: {
        chamadoId: id,
        tipo: d.tipo,
        usuarioId: d.tipo === "TECNICO" ? d.usuarioId : null,
        equipe: d.tipo === "EQUIPE" ? d.equipe : null,
        fornecedorId: d.tipo === "TERCEIRIZADA" ? d.fornecedorId : null,
        contratoRef: d.contratoRef ?? null,
        createdById: u.id,
      },
    });
    await tx.chamadoEvento.create({ data: { chamadoId: id, tipo: "ATRIBUICAO", texto: `Atribuído a ${nome ?? "—"}`, usuarioId: u.id, dados: { ...d } } });
    await auditar({ usuarioId: u.id, acao: "atribuir", entidade: "manutencao.chamado", entidadeId: id, dados: { ...d } }, tx);
  });
  if (d.tipo === "TECNICO" && d.usuarioId && d.usuarioId !== u.id) {
    await notificar([d.usuarioId], { titulo: `Chamado ${c.protocolo} atribuído a você`, corpo: c.descricao?.slice(0, 120) ?? undefined, link: `/painel/manutencao/chamados/${id}` });
  }
  await depois(id, u, `${c.protocolo}: atribuído a ${nome}`);
}

export interface DadosRegistro {
  texto?: string | null;
  publico?: boolean;
  horas?: number | null;
  materiais?: string | null;
  fotos?: File[];
  rotuloFotos?: "antes" | "depois";
}

/** Comentário (interno ou público), horas, materiais usados e fotos de antes/depois. */
export async function registrar(id: string, d: DadosRegistro, u: UsuarioAtual) {
  if (!u.pode(P.chamadoAtualizar)) throw new ErroValidacao({ texto: "Seu papel não permite registrar no chamado." });
  const c = await db.chamado.findUniqueOrThrow({ where: { id } });
  const nada = !d.texto?.trim() && !d.horas && !d.materiais?.trim() && !d.fotos?.length;
  if (nada) throw new ErroValidacao({ texto: "Escreva um comentário, informe horas, materiais ou anexe fotos." });
  if (d.horas != null && (d.horas <= 0 || d.horas > 200)) throw new ErroValidacao({ horas: "Informe as horas entre 0,25 e 200." });

  if (d.texto?.trim()) {
    await db.chamadoEvento.create({ data: { chamadoId: id, tipo: "COMENTARIO", publico: !!d.publico, texto: d.texto.trim(), usuarioId: u.id } });
  }
  if (d.horas) await db.chamadoEvento.create({ data: { chamadoId: id, tipo: "HORAS", horas: d.horas, texto: `${d.horas} h de trabalho`, usuarioId: u.id } });
  if (d.materiais?.trim()) await db.chamadoEvento.create({ data: { chamadoId: id, tipo: "MATERIAL", texto: d.materiais.trim(), usuarioId: u.id } });
  for (const f of d.fotos ?? []) {
    const a = await salvarImagem({ arquivo: f, entidade: "manutencao.chamado", entidadeId: id, rotulo: d.rotuloFotos ?? "depois", usuarioId: u.id });
    await db.chamadoEvento.create({ data: { chamadoId: id, tipo: "FOTO", usuarioId: u.id, dados: { anexoId: a.id, rotulo: d.rotuloFotos ?? "depois" } } });
  }
  await db.chamado.update({ where: { id }, data: { version: { increment: 1 } } });
  await auditar({ usuarioId: u.id, acao: "registrar", entidade: "manutencao.chamado", entidadeId: id });
  await depois(id, u, `${c.protocolo}: novo registro`);
}

/** Ações em massa (fila): mudar status ou atribuir vários chamados. */
export async function acaoEmMassa(ids: string[], acao: { tipo: "status"; para: StatusChamado } | { tipo: "atribuir"; dados: DadosAtribuicao }, u: UsuarioAtual) {
  const chamados = await db.chamado.findMany({ where: { id: { in: ids } }, select: { id: true, version: true, protocolo: true } });
  const falhas: string[] = [];
  for (const c of chamados) {
    try {
      if (acao.tipo === "status") await mudarStatus(c.id, c.version, { para: acao.para }, u);
      else await atribuir(c.id, c.version, acao.dados, u);
    } catch (e) {
      falhas.push(`${c.protocolo}: ${e instanceof Error ? e.message : "erro"}`);
    }
  }
  return { ok: chamados.length - falhas.length, falhas };
}

/** Pessoas que podem receber chamados (técnicos e gestores). */
export async function responsaveisPossiveis() {
  const papeis = await db.papel.findMany({ where: { codigo: { in: ["manutencao:tecnico", "manutencao:gestor"] } } });
  return db.usuario.findMany({
    where: { ativo: true, papeis: { some: { papelId: { in: papeis.map((p) => p.id) } } } },
    select: { id: true, nome: true },
    orderBy: { nome: "asc" },
  });
}
