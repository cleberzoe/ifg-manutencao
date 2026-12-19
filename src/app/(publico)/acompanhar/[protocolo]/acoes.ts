"use server";

import { revalidatePath } from "next/cache";
import type { EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { avaliarAtendimento, reabrirAviso } from "@/modules/manutencao/servicos/avisos";

export async function avaliarAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const protocolo = String(form.get("protocolo"));
  try {
    await avaliarAtendimento(protocolo, String(form.get("chave")), Number(form.get("nota")), String(form.get("comentario") ?? "").trim().slice(0, 500) || null);
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: e.message };
    throw e;
  }
  revalidatePath(`/acompanhar/${protocolo}`);
  return { ok: true, mensagem: "Obrigado pela avaliação!" };
}

export async function reabrirAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const protocolo = String(form.get("protocolo"));
  try {
    await reabrirAviso(protocolo, String(form.get("chave")), String(form.get("motivo") ?? "").slice(0, 500));
  } catch (e) {
    if (e instanceof ErroValidacao) return { erro: e.message };
    throw e;
  }
  revalidatePath(`/acompanhar/${protocolo}`);
  return { ok: true, mensagem: "Aviso reaberto. A equipe vai analisar de novo." };
}
