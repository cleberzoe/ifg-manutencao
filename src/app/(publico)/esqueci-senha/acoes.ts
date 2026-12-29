"use server";

import { after } from "next/server";
import { z } from "zod";
import { errosDoZod, formParaObjeto, ipDaRequisicao, type EstadoForm } from "@/core/acoes";
import { pedirRedefinicao } from "@/core/auth/redefinicao";
import { emailHabilitado, env } from "@/core/env";
import { hashIp } from "@/core/limite";

const schema = z.object({ email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")) });

export async function pedirLinkAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  if (!env().AUTH_LOCAL_LOGIN || !emailHabilitado()) return { erro: "O envio de e-mails não está ativo. Peça ao administrador do sistema para gerar uma nova senha." };
  const d = schema.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  const ip = hashIp(await ipDaRequisicao());
  // Depois da resposta: nem a mensagem nem a demora revelam se o e-mail tem conta
  after(() => pedirRedefinicao(d.data.email, ip).catch((e) => console.error("[email] Falha ao enviar o link de redefinição:", e)));
  return { ok: true };
}
