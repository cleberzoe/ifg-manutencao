"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { P } from "@/modules/contratos/permissoes";
import {
  andamentoMarco,
  criarMarco,
  designarResponsavel,
  dispensarResponsavel,
  salvarContrato,
  schemaAndamentoMarco,
  schemaContrato,
  schemaMarco,
  schemaResponsavel,
} from "@/modules/contratos/servico";

async function executar<T>(f: () => Promise<T>): Promise<{ ok: true; valor: T } | { ok: false; estado: EstadoForm }> {
  try {
    return { ok: true, valor: await f() };
  } catch (e) {
    if (e instanceof ErroValidacao) return { ok: false, estado: { erros: e.campos } };
    throw e;
  }
}

export async function salvarContratoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaContrato.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const r = await executar(() => salvarContrato(d.data, u.id));
  if (!r.ok) return r.estado;
  revalidatePath("/painel/contratos");
  redirect(`/painel/contratos/${r.valor.id}?salvo=1`);
}

export async function designarAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaResponsavel.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const r = await executar(() => designarResponsavel(d.data, u.id));
  if (!r.ok) return r.estado;
  revalidatePath(`/painel/contratos/${d.data.contratoId}`);
  return { ok: true, mensagem: "Designação registrada." };
}

export async function dispensarAcao(form: FormData) {
  const u = await exigirPermissao(P.gerenciar);
  const id = String(form.get("id") ?? "");
  const r = await dispensarResponsavel(id, u.id);
  revalidatePath(`/painel/contratos/${r.contratoId}`);
}

export async function criarMarcoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaMarco.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const r = await executar(() => criarMarco(d.data, u.id));
  if (!r.ok) return r.estado;
  revalidatePath(`/painel/contratos/${d.data.contratoId}`);
  return { ok: true, mensagem: "Prazo registrado." };
}

export async function andamentoMarcoAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao(P.gerenciar);
  const d = schemaAndamentoMarco.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const r = await executar(() => andamentoMarco(d.data, u.id));
  if (!r.ok) return r.estado;
  revalidatePath(`/painel/contratos/${r.valor.contratoId}`);
  return { ok: true, mensagem: "Prazo atualizado." };
}
