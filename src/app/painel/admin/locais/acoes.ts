"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirPermissao } from "@/core/auth/sessao";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { ErroValidacao } from "@/core/erros";
import { duplicarLocal, salvarLocal, schemaDuplicar, schemaLocal } from "@/core/locais/servico";

export async function salvarLocalAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao("core.local.gerenciar");
  const d = schemaLocal.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  try {
    await salvarLocal(d.data, u.id);
  } catch (e) {
    if (e instanceof ErroValidacao) return { erros: e.campos };
    throw e;
  }
  revalidatePath("/painel/admin/locais");
  redirect("/painel/admin/locais?salvo=1");
}

export async function duplicarLocalAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const u = await exigirPermissao("core.local.gerenciar");
  const d = schemaDuplicar.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  let total: number;
  try {
    ({ total } = await duplicarLocal(d.data, u.id));
  } catch (e) {
    if (e instanceof ErroValidacao) return { erros: e.campos };
    throw e;
  }
  revalidatePath("/painel/admin/locais");
  redirect(`/painel/admin/locais?duplicado=${total}`);
}
