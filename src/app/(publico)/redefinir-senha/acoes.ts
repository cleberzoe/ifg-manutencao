"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { errosDoZod, formParaObjeto, type EstadoForm } from "@/core/acoes";
import { concluirRedefinicao } from "@/core/auth/redefinicao";
import { validarForcaSenha } from "@/core/auth/senha";
import { env } from "@/core/env";

const schema = z
  .object({
    codigo: z.string().min(1),
    nova: z.string().superRefine((v, ctx) => {
      const erro = validarForcaSenha(v);
      if (erro) ctx.addIssue({ code: "custom", message: erro });
    }),
    confirmacao: z.string(),
  })
  .refine((d) => d.nova === d.confirmacao, { path: ["confirmacao"], message: "As duas senhas não são iguais." });

export async function redefinirSenhaAcao(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const d = schema.safeParse(formParaObjeto(form));
  if (!d.success) return { erros: errosDoZod(d.error) };
  if (!env().AUTH_LOCAL_LOGIN || !(await concluirRedefinicao(d.data.codigo, d.data.nova))) {
    return { erro: "Este link não vale mais. Peça um novo em “Esqueci minha senha”." };
  }
  redirect("/entrar?redefinida=1");
}
