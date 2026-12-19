"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirPermissao, exigirUsuario } from "@/core/auth/sessao";
import type { EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import type { Prioridade, StatusChamado, TipoResponsavel } from "@/generated/prisma/enums";
import { P } from "@/modules/manutencao/permissoes";
import { acaoEmMassa, atribuir, ErroConflito, mudarPrioridade, mudarStatus, registrar } from "@/modules/manutencao/servicos/chamados";

export interface EstadoChamado extends EstadoForm {
  conflito?: boolean;
}

function tratar(e: unknown): EstadoChamado {
  if (e instanceof ErroConflito) return { erro: e.message, conflito: true };
  if (e instanceof ErroValidacao) return { erro: e.message, erros: e.campos };
  throw e;
}

function concluir(id: string, mensagem: string): EstadoChamado {
  revalidatePath(`/painel/manutencao/chamados/${id}`);
  revalidatePath("/painel/manutencao", "layout");
  return { ok: true, mensagem };
}

export async function mudarStatusAcao(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoVer);
  const id = String(form.get("id"));
  const data = String(form.get("agendadoPara") ?? "");
  try {
    await mudarStatus(
      id,
      Number(form.get("version")),
      {
        para: String(form.get("para")) as StatusChamado,
        justificativa: String(form.get("justificativa") ?? "") || null,
        duplicadoDeProtocolo: String(form.get("duplicadoDe") ?? "") || null,
        agendadoPara: data ? new Date(`${data}:00-03:00`) : null,
      },
      u,
    );
  } catch (e) {
    return tratar(e);
  }
  return concluir(id, "Status atualizado.");
}

export async function mudarPrioridadeAcao(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoTriar);
  const id = String(form.get("id"));
  try {
    await mudarPrioridade(id, Number(form.get("version")), String(form.get("prioridade")) as Prioridade, u);
  } catch (e) {
    return tratar(e);
  }
  return concluir(id, "Prioridade atualizada.");
}

export async function atribuirAcao(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoTriar);
  const id = String(form.get("id"));
  const tipo = String(form.get("tipo")) as TipoResponsavel;
  try {
    await atribuir(
      id,
      Number(form.get("version")),
      {
        tipo,
        usuarioId: String(form.get("usuarioId") ?? "") || null,
        equipe: String(form.get("equipe") ?? "") || null,
        fornecedorId: String(form.get("fornecedorId") ?? "") || null,
        contratoRef: String(form.get("contratoRef") ?? "") || null,
      },
      u,
    );
  } catch (e) {
    return tratar(e);
  }
  return concluir(id, "Responsável definido.");
}

export async function registrarAcao(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoAtualizar);
  const id = String(form.get("id"));
  const horas = String(form.get("horas") ?? "").replace(",", ".");
  try {
    await registrar(
      id,
      {
        texto: String(form.get("texto") ?? ""),
        publico: form.get("publico") === "on",
        horas: horas ? Number(horas) : null,
        materiais: String(form.get("materiais") ?? ""),
        fotos: form.getAll("fotos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 5),
        rotuloFotos: form.get("rotuloFotos") === "antes" ? "antes" : "depois",
      },
      u,
    );
  } catch (e) {
    return tratar(e);
  }
  return concluir(id, "Registro salvo.");
}

export async function acaoEmMassaAcao(_: EstadoChamado, form: FormData): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoTriar);
  const ids = form.getAll("ids").map(String);
  if (!ids.length) return { erro: "Marque pelo menos um chamado." };
  const acao = String(form.get("acao"));
  const r =
    acao === "atribuir"
      ? await acaoEmMassa(ids, { tipo: "atribuir", dados: { tipo: "TECNICO", usuarioId: String(form.get("usuarioId") ?? "") } }, u)
      : await acaoEmMassa(ids, { tipo: "status", para: String(form.get("para")) as StatusChamado }, u);
  revalidatePath("/painel/manutencao", "layout");
  return r.falhas.length
    ? { ok: r.ok > 0, erro: `${r.ok} atualizado(s). Não foi possível: ${r.falhas.join("; ")}` }
    : { ok: true, mensagem: `${r.ok} chamado(s) atualizado(s).` };
}

/** Kanban: mover um cartão de coluna. */
export async function moverNoQuadro(id: string, version: number, para: StatusChamado): Promise<EstadoChamado> {
  const u = await exigirPermissao(P.chamadoVer);
  try {
    await mudarStatus(id, version, { para }, u);
  } catch (e) {
    return tratar(e);
  }
  revalidatePath("/painel/manutencao", "layout");
  return { ok: true };
}

export async function abrirComoEquipe() {
  await exigirUsuario();
  redirect("/avisar");
}
