import { forbidden, notFound } from "next/navigation";
import { db } from "@/core/db";
import { exigirUsuario, type UsuarioAtual } from "@/core/auth/sessao";
import type { FuncaoContrato } from "@/generated/prisma/enums";
import { P } from "../permissoes";

export interface AcessoContrato {
  usuario: UsuarioAtual;
  /** Funções em que o usuário está designado neste contrato (titular ou substituto). */
  funcoes: FuncaoContrato[];
  /** Gestão de contratos da GEAD: vê e edita a fiscalização de todos. */
  geral: boolean;
  ver: boolean;
  editar: boolean;
  /** Recebimento definitivo: permissão + designação como gestor. */
  definitivo: boolean;
}

export function calcularAcesso(u: Pick<UsuarioAtual, "pode">, funcoes: FuncaoContrato[]) {
  const geral = u.pode(P.gerenciar);
  const designado = funcoes.length > 0;
  return {
    geral,
    ver: u.pode(P.fiscalizacaoVer) && (geral || designado),
    editar: u.pode(P.fiscalizacaoEditar) && (geral || designado),
    definitivo: u.pode(P.receberDefinitivo) && funcoes.includes("GESTOR"),
  };
}

export async function acessoContrato(contratoId: string, u?: UsuarioAtual): Promise<AcessoContrato> {
  const usuario = u ?? (await exigirUsuario());
  const funcoes = usuario.servidorId
    ? (
        await db.contratoResponsavel.findMany({
          where: { contratoId, servidorId: usuario.servidorId, ativo: true },
          select: { funcao: true },
        })
      ).map((r) => r.funcao)
    : [];
  return { usuario, funcoes, ...calcularAcesso(usuario, funcoes) };
}

/** Para páginas e ações: confere o acesso à fiscalização do contrato. */
export async function exigirFiscalizacao(contratoId: string, nivel: "ver" | "editar"): Promise<AcessoContrato> {
  const a = await acessoContrato(contratoId);
  if (!a[nivel]) forbidden();
  return a;
}

/** Acha o contrato de uma fiscalização e confere o acesso. */
export async function exigirAcessoFiscalizacao(fiscalizacaoId: string, nivel: "ver" | "editar") {
  const f = await db.fiscalizacao.findUnique({ where: { id: fiscalizacaoId }, select: { contratoId: true } });
  if (!f) notFound();
  return { contratoId: f.contratoId, ...(await exigirFiscalizacao(f.contratoId, nivel)) };
}

export async function exigirAcessoNota(notaId: string, nivel: "ver" | "editar") {
  const n = await db.notaFiscal.findUnique({ where: { id: notaId }, select: { fiscalizacaoId: true, fiscalizacao: { select: { contratoId: true } } } });
  if (!n) notFound();
  return { fiscalizacaoId: n.fiscalizacaoId, contratoId: n.fiscalizacao.contratoId, ...(await exigirFiscalizacao(n.fiscalizacao.contratoId, nivel)) };
}

export async function exigirAcessoDocumento(documentoId: string, nivel: "ver" | "editar") {
  const d = await db.documentoGerado.findUnique({ where: { id: documentoId }, select: { fiscalizacaoId: true, fiscalizacao: { select: { contratoId: true } } } });
  if (!d) notFound();
  return { fiscalizacaoId: d.fiscalizacaoId, contratoId: d.fiscalizacao.contratoId, ...(await exigirFiscalizacao(d.fiscalizacao.contratoId, nivel)) };
}
